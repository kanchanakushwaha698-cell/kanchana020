require('dotenv').config();
const { sequelize } = require('../src/models');

(async () => {
  const qi = sequelize.getQueryInterface();
  try {
    const indexes = await qi.showIndex('videos');
    console.log('Existing indexes on videos:', indexes.map(i => ({ name: i.name, unique: i.unique, fields: i.fields.map(f => f.attribute) })));

    // Find any UNIQUE index that only covers ["source"] and drop it
    const bad = indexes.find(ix => ix.unique && ix.fields && ix.fields.length === 1 && (ix.fields[0].attribute === 'source' || ix.fields[0].name === 'source'));
    if (bad) {
      console.log('Dropping unexpected unique index on source:', bad.name);
      await qi.removeIndex('videos', bad.name);
      console.log('Removed index:', bad.name);
    } else {
      console.log('No bad unique index on source found.');
    }

    // Ensure (source, sourceId) composite unique exists; if SQLite lacks partial index, create non-partial
    const composite = indexes.find(ix => ix.unique && ix.fields && ix.fields.length === 2 && ix.fields.every(f => ['source','sourceId'].includes(f.attribute)));
    if (!composite) {
      const indexName = 'videos_source_sourceId_unique';
      console.log('Creating composite unique index (source, sourceId):', indexName);
      await qi.addIndex('videos', ['source','sourceId'], { unique: true, name: indexName });
      console.log('Created index:', indexName);
    } else {
      console.log('Composite unique index already exists:', composite.name);
    }

    await sequelize.close();
    process.exit(0);
  } catch (e) {
    console.error('Index fix failed:', e);
    process.exit(1);
  }
})();
