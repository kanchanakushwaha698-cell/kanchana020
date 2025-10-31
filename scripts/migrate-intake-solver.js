const { sequelize, UserRequest, SolverProfile } = require('../src/models');

async function migrate() {
  try {
    console.log('🔄 Starting database migration for UserRequest and SolverProfile...');

    // Connect to database
    await sequelize.authenticate();
    console.log('✅ Database connected');

    // Create tables
    await UserRequest.sync({ force: false, alter: true });
    console.log('✅ user_requests table created/updated');

    await SolverProfile.sync({ force: false, alter: true });
    console.log('✅ solver_profiles table created/updated');

    // Verify tables
    const [userRequestsInfo] = await sequelize.query('PRAGMA table_info(user_requests)');
    console.log('\n📋 user_requests table structure:');
    console.log(JSON.stringify(userRequestsInfo, null, 2));

    const [solverProfilesInfo] = await sequelize.query('PRAGMA table_info(solver_profiles)');
    console.log('\n📋 solver_profiles table structure:');
    console.log(JSON.stringify(solverProfilesInfo, null, 2));

    console.log('\n✅ Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

migrate();
