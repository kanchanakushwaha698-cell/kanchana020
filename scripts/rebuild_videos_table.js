require('dotenv').config();
const { sequelize } = require('../src/models');

async function getTableColumns(qi, table) {
  const rows = await qi.sequelize.query(`PRAGMA table_info(${table});`, { type: qi.sequelize.QueryTypes.SELECT });
  return rows.map(r => ({ cid: r.cid, name: r.name, type: r.type, notnull: !!r.notnull, dflt_value: r.dflt_value, pk: !!r.pk }));
}

function sanitizeType(t){
  // SQLite is permissive; keep original type when possible
  if (!t || !t.trim()) return 'TEXT';
  return t;
}

(async () => {
  const qi = sequelize.getQueryInterface();
  const t = 'videos';
  try {
    const cols = await getTableColumns(qi, t);
    if (!cols.length) {
      console.error('Table videos not found.');
      process.exit(1);
    }
    console.log('Current columns:', cols);

    // Build column definitions for new table (remove implicit unique constraints)
    // Preserve all existing columns, but drop any UNIQUE inline declaration (handled at index stage).
    const colDefs = cols.map(c => {
      let line = `\`${c.name}\` ${sanitizeType(c.type)}`;
      if (c.pk) {
        // preserve integer pk autoincrement if present
        line += ' PRIMARY KEY';
        if (/INT/i.test(c.type)) line += ' AUTOINCREMENT';
      } else {
        if (c.notnull) line += ' NOT NULL';
        if (c.dflt_value !== null && c.dflt_value !== undefined) {
          line += ` DEFAULT ${c.dflt_value}`;
        }
      }
      return line;
    });

    // Create temporary table
    const tmp = 'videos_tmp_rebuild';
    await qi.sequelize.query('BEGIN TRANSACTION');
    await qi.sequelize.query(`DROP TABLE IF EXISTS ${tmp};`);
    const createSql = `CREATE TABLE ${tmp} (\n  ${colDefs.join(',\n  ')}\n);`;
    console.log('Creating new table with SQL:\n', createSql);
    await qi.sequelize.query(createSql);

    // Copy data
    const colList = cols.map(c => `\`${c.name}\``).join(', ');
    const insertSql = `INSERT INTO ${tmp} (${colList}) SELECT ${colList} FROM ${t};`;
    console.log('Copying data...');
    await qi.sequelize.query(insertSql);

    // Replace old table
    await qi.sequelize.query(`DROP TABLE ${t};`);
    await qi.sequelize.query(`ALTER TABLE ${tmp} RENAME TO ${t};`);

    // Recreate desired indexes (non-unique on source; unique on url; unique composite on (source, sourceId))
    // Drop if exist first
    const idxList = [
      { name: 'videos_source', sql: `CREATE INDEX IF NOT EXISTS videos_source ON ${t}(source);` },
      { name: 'videos_url', sql: `CREATE UNIQUE INDEX IF NOT EXISTS videos_url ON ${t}(url);` },
      { name: 'videos_source_source_id', sql: `CREATE UNIQUE INDEX IF NOT EXISTS videos_source_source_id ON ${t}(source, sourceId);` },
      { name: 'videos_published_at', sql: `CREATE INDEX IF NOT EXISTS videos_published_at ON ${t}(publishedAt);` },
      { name: 'videos_is_visible', sql: `CREATE INDEX IF NOT EXISTS videos_is_visible ON ${t}(isVisible);` },
      { name: 'videos_hash', sql: `CREATE INDEX IF NOT EXISTS videos_hash ON ${t}(hash);` },
      { name: 'videos_sort_order', sql: `CREATE INDEX IF NOT EXISTS videos_sort_order ON ${t}(sortOrder);` }
    ];

    console.log('Recreating indexes...');
    for (const idx of idxList) {
      await qi.sequelize.query(idx.sql);
    }

    await qi.sequelize.query('COMMIT');
    console.log('Rebuild complete.');
    await sequelize.close();
    process.exit(0);
  } catch (e) {
    console.error('Rebuild failed:', e);
    try { await qi.sequelize.query('ROLLBACK'); } catch {}
    process.exit(1);
  }
})();
