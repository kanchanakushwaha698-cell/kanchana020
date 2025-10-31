const bcrypt = require('bcryptjs');
const { sequelize } = require('./src/config/database');
const User = require('./src/models/User');

async function createAdminUser() {
  try {
    // Initialize database connection
    await sequelize.authenticate();
    console.log('Database connection established.');

    // Create admin user
    const hashedPassword = await bcrypt.hash('admin123', 12);
    
    const adminUser = await User.create({
      name: 'Admin User',
      username: 'admin', 
      email: 'admin@test.com',
      mobile: '+91-1234567890',
      password: hashedPassword,
      role: 'admin',
      permissions: JSON.stringify(['read', 'write', 'delete', 'admin']),
      emailVerified: true,
      isActive: true
    });

    console.log('✅ Admin user created successfully:');
    console.log(`   Name: ${adminUser.name}`);
    console.log(`   Username: ${adminUser.username}`);
    console.log(`   Email: ${adminUser.email}`);
    console.log(`   Mobile: ${adminUser.mobile}`);
    console.log(`   Password: admin123`);
    console.log(`   Role: ${adminUser.role}`);

    process.exit(0);
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      console.log('⚠️  Admin user already exists');
      console.log('   Username: admin');
      console.log('   Email: admin@test.com');
      console.log('   Password: admin123');
    } else {
      console.error('❌ Error creating admin user:', error.message);
    }
    process.exit(1);
  }
}

createAdminUser();