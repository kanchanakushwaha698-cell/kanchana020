// Migration script to add description column to banners table
const { sequelize } = require('./src/models/mysql');

async function addDescriptionColumn() {
  try {
    console.log('🔄 Adding description column to banners table...');
    
    // Check if column already exists (works for SQLite)
    const [results] = await sequelize.query(`
      PRAGMA table_info(banners);
    `);
    
    const columnExists = results.some(col => col.name === 'description');
    
    if (columnExists) {
      console.log('✅ Description column already exists!');
      console.log('✅ You can now edit banner descriptions in the admin panel');
      process.exit(0);
    }
    
    // SQLite syntax (no IF NOT EXISTS or COMMENT support)
    await sequelize.query(`
      ALTER TABLE banners ADD COLUMN description TEXT;
    `);
    
    console.log('✅ Description column added successfully!');
    console.log('✅ You can now edit banner descriptions in the admin panel');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error adding description column:', error.message);
    console.log('\n💡 If the column already exists, the server will auto-sync it.');
    process.exit(1);
  }
}

addDescriptionColumn();
