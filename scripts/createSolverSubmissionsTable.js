const { sequelize } = require('../src/config/database');

async function createSolverSubmissionsTable() {
  try {
    console.log('Creating solver_submissions table...');
    
    // Drop table first
    await sequelize.query('DROP TABLE IF EXISTS solver_submissions;');
    console.log('✅ Old table dropped');

    await sequelize.query(`
      CREATE TABLE solver_submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        platform VARCHAR(50) NOT NULL DEFAULT 'general',
        issue_type VARCHAR(100) NOT NULL,
        details TEXT NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(20),
        status VARCHAR(50) NOT NULL DEFAULT 'new',
        priority VARCHAR(20) DEFAULT 'medium',
        assigned_to INTEGER,
        notes TEXT,
        resolved_at DATETIME,
        metadata JSON,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
      );
    `);

    console.log('✅ solver_submissions table created successfully');

    // Create indexes
    await sequelize.query('CREATE INDEX IF NOT EXISTS idx_solver_platform ON solver_submissions(platform);');
    await sequelize.query('CREATE INDEX IF NOT EXISTS idx_solver_status ON solver_submissions(status);');
    await sequelize.query('CREATE INDEX IF NOT EXISTS idx_solver_email ON solver_submissions(email);');
    await sequelize.query('CREATE INDEX IF NOT EXISTS idx_solver_created ON solver_submissions(created_at);');
    
    console.log('✅ Indexes created successfully');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error creating table:', error);
    process.exit(1);
  }
}

createSolverSubmissionsTable();
