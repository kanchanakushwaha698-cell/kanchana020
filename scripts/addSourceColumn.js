const { sequelize } = require('../src/config/database');

async function addSourceColumn() {
  try {
    console.log('🔧 Adding source column to solver_submissions table...');
    
    await sequelize.query(`
      ALTER TABLE solver_submissions 
      ADD COLUMN source VARCHAR(50) DEFAULT 'solver_tools'
    `);
    
    console.log('✅ Source column added successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error adding source column:', error.message);
    process.exit(1);
  }
}

addSourceColumn();
