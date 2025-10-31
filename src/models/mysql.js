const { sequelize } = require('../config/database');

// Import all models (they are already defined with sequelize.define)
const User = require('./User');
const Blog = require('./Blog');
const Product = require('./Product');
const Service = require('./Service');
const Chat = require('./Chat');
const Video = require('./Video');
const VideoSourceConfig = require('./VideoSourceConfig');
const SiteSettings = require('./SiteSettings');
const GlobalSettings = require('./GlobalSettings');
const SyncState = require('./SyncState');

// Create models object
const models = {
  User,
  Blog,
  Product,
  Service,
  Chat,
  Video,
  VideoSourceConfig,
  SiteSettings,
  GlobalSettings,
  SyncState
};

// Define associations if any models have associate functions
Object.keys(models).forEach(modelName => {
  if (models[modelName].associate) {
    models[modelName].associate(models);
  }
});

// Database initialization function
async function initDatabase() {
  try {
    // Test the connection
    await sequelize.authenticate();
    console.log('✅ Database Connection has been established successfully.');

    // Sync all models
    await sequelize.sync({ 
      force: false, // Don't drop existing tables
      alter: true   // Allow altering existing tables to match schema
    });
    console.log('✅ All models were synchronized successfully.');

    return { success: true, models, sequelize };
  } catch (error) {
    console.error('❌ Unable to initialize database:', error);
    throw error;
  }
}

module.exports = {
  initDatabase,
  sequelize,
  models,
  ...models
};