// Migration script to add new support ticket management features
const { sequelize } = require('../src/config/database');

async function migrate() {
  try {
    console.log('🔄 Starting migration...');
    
    // Add new columns to support_tickets table
    const ticketMigrations = [
      'ALTER TABLE support_tickets ADD COLUMN ticket_name VARCHAR(200)',
      'ALTER TABLE support_tickets ADD COLUMN service_id INTEGER REFERENCES services(id)',
      'ALTER TABLE support_tickets ADD COLUMN solver_id INTEGER REFERENCES users(id)',
      'ALTER TABLE support_tickets ADD COLUMN tags JSON DEFAULT "[]"',
      'ALTER TABLE support_tickets ADD COLUMN sla_deadline DATETIME',
      'ALTER TABLE support_tickets ADD COLUMN sla_breached TINYINT(1) DEFAULT 0',
      'ALTER TABLE support_tickets ADD COLUMN last_activity_at DATETIME'
    ];

    // Update status enum (SQLite doesn't support ALTER TYPE, so we skip for now)
    
    // Create ticket_messages table
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS ticket_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id INTEGER NOT NULL,
        author_type TEXT NOT NULL DEFAULT 'user',
        author_id INTEGER,
        body TEXT NOT NULL,
        is_internal TINYINT(1) DEFAULT 0,
        attachments JSON DEFAULT '[]',
        metadata JSON DEFAULT '{}',
        created_at DATETIME NOT NULL,
        FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ Created ticket_messages table');

    // Create ticket_audit_logs table
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS ticket_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_id INTEGER NOT NULL,
        actor_id INTEGER,
        actor_type TEXT DEFAULT 'admin',
        action VARCHAR(100) NOT NULL,
        field VARCHAR(50),
        old_value TEXT,
        new_value TEXT,
        metadata JSON DEFAULT '{}',
        ip_address VARCHAR(45),
        created_at DATETIME NOT NULL,
        FOREIGN KEY (ticket_id) REFERENCES support_tickets(id) ON DELETE CASCADE
      )
    `);
    console.log('✅ Created ticket_audit_logs table');

    // Try to add columns one by one (some may already exist)
    for (const sql of ticketMigrations) {
      try {
        await sequelize.query(sql);
        console.log(`✅ Executed: ${sql.substring(0, 50)}...`);
      } catch (err) {
        if (err.message.includes('duplicate column')) {
          console.log(`⚠️  Column already exists: ${sql.substring(0, 50)}...`);
        } else {
          console.error(`❌ Error: ${err.message}`);
        }
      }
    }

    // Create indexes
    await sequelize.query('CREATE INDEX IF NOT EXISTS idx_ticket_messages_ticket_id ON ticket_messages(ticket_id)');
    await sequelize.query('CREATE INDEX IF NOT EXISTS idx_ticket_audit_logs_ticket_id ON ticket_audit_logs(ticket_id)');
    
    console.log('✅ Migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    throw error;
  }
}

migrate()
  .then(() => {
    console.log('🎉 All done!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
  });
