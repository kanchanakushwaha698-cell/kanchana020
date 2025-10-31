const { sequelize } = require('../config/database');

// Import all models
const User = require('./User');
const Video = require('./Video');
const Blog = require('./Blog');
const Product = require('./Product');
const Service = require('./Service');
const GlobalSettings = require('./GlobalSettings');
const SiteSettings = require('./SiteSettings');
const Setting = require('./Setting');
const SyncState = require('./SyncState');
const VideoSourceConfig = require('./VideoSourceConfig');
const SupportTicket = require('./SupportTicket');
const TicketMessage = require('./TicketMessage');
const TicketAuditLog = require('./TicketAuditLog');
const SupportCategory = require('./SupportCategory')(sequelize);
const UserRequest = require('./UserRequest')(sequelize);
const SolverProfile = require('./SolverProfile')(sequelize);
const SolverSubmission = require('./SolverSubmission');
const Ad = require('./Ad');
const Banner = require('./Banner');

// Define associations
// User associations
User.hasMany(Video, { 
  foreignKey: 'addedBy', 
  as: 'videos',
  onDelete: 'SET NULL'
});

User.hasMany(Blog, { 
  foreignKey: 'authorId', 
  as: 'blogs',
  onDelete: 'SET NULL'
});

User.hasMany(Product, { 
  foreignKey: 'addedById', 
  as: 'products',
  onDelete: 'SET NULL'
});

User.hasMany(GlobalSettings, { 
  foreignKey: 'lastModifiedBy', 
  as: 'modifiedSettings',
  onDelete: 'SET NULL'
});

User.hasMany(SyncState, { 
  foreignKey: 'triggeredBy', 
  as: 'triggeredSyncs',
  onDelete: 'SET NULL'
});

User.hasMany(VideoSourceConfig, { 
  foreignKey: 'createdBy', 
  as: 'createdConfigs',
  onDelete: 'SET NULL'
});

User.hasMany(VideoSourceConfig, { 
  foreignKey: 'lastModifiedBy', 
  as: 'modifiedConfigs',
  onDelete: 'SET NULL'
});

User.hasMany(SupportTicket, {
  foreignKey: 'userId',
  as: 'supportTickets',
  onDelete: 'SET NULL'
});

User.hasMany(SupportTicket, {
  foreignKey: 'assignedTo',
  as: 'assignedSupportTickets',
  onDelete: 'SET NULL'
});

// Video associations
Video.belongsTo(User, { 
  foreignKey: 'addedBy', 
  as: 'author'
});

Video.belongsTo(VideoSourceConfig, { 
  foreignKey: 'sourceConfigId', 
  as: 'sourceConfig'
});

// Blog associations
Blog.belongsTo(User, { 
  foreignKey: 'authorId', 
  as: 'author'
});

// Product associations
Product.belongsTo(User, { 
  foreignKey: 'addedById', 
  as: 'addedBy'
});

// GlobalSettings associations
GlobalSettings.belongsTo(User, { 
  foreignKey: 'lastModifiedBy', 
  as: 'modifier'
});

// SyncState associations
SyncState.belongsTo(User, { 
  foreignKey: 'triggeredBy', 
  as: 'trigger'
});

// VideoSourceConfig associations
VideoSourceConfig.belongsTo(User, { 
  foreignKey: 'createdBy', 
  as: 'creator'
});

VideoSourceConfig.belongsTo(User, { 
  foreignKey: 'lastModifiedBy', 
  as: 'modifier'
});

VideoSourceConfig.hasMany(Video, { 
  foreignKey: 'sourceConfigId', 
  as: 'videos',
  onDelete: 'SET NULL'
});

SupportTicket.belongsTo(User, {
  foreignKey: 'userId',
  as: 'requester'
});

SupportTicket.belongsTo(User, {
  foreignKey: 'assignedTo',
  as: 'assignee'
});

SupportTicket.belongsTo(User, {
  foreignKey: 'solverId',
  as: 'solver'
});

SupportTicket.belongsTo(User, {
  foreignKey: 'lastUpdatedBy',
  as: 'updatedBy'
});

SupportTicket.belongsTo(SupportCategory, {
  foreignKey: 'serviceId',
  as: 'serviceCategory'
});

SupportCategory.hasMany(SupportTicket, {
  foreignKey: 'serviceId',
  as: 'tickets',
  onDelete: 'SET NULL'
});

SupportTicket.hasMany(TicketMessage, {
  foreignKey: 'ticketId',
  as: 'messages',
  onDelete: 'CASCADE'
});

SupportTicket.hasMany(TicketAuditLog, {
  foreignKey: 'ticketId',
  as: 'auditLogs',
  onDelete: 'CASCADE'
});

TicketMessage.belongsTo(SupportTicket, {
  foreignKey: 'ticketId',
  as: 'ticket'
});

TicketMessage.belongsTo(User, {
  foreignKey: 'authorId',
  as: 'author'
});

TicketAuditLog.belongsTo(SupportTicket, {
  foreignKey: 'ticketId',
  as: 'ticket'
});

TicketAuditLog.belongsTo(User, {
  foreignKey: 'actorId',
  as: 'actor'
});

// User Request (Intake) associations
UserRequest.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

UserRequest.belongsTo(SupportCategory, {
  foreignKey: 'detectedServiceId',
  as: 'detectedService'
});

UserRequest.belongsTo(SupportCategory, {
  foreignKey: 'assignedServiceId',
  as: 'assignedService'
});

UserRequest.belongsTo(User, {
  foreignKey: 'assignedSolverId',
  as: 'assignedSolver'
});

UserRequest.belongsTo(SupportTicket, {
  foreignKey: 'convertedTicketId',
  as: 'convertedTicket'
});

UserRequest.belongsTo(User, {
  foreignKey: 'convertedBy',
  as: 'converter'
});

User.hasMany(UserRequest, {
  foreignKey: 'userId',
  as: 'supportRequests'
});

User.hasMany(UserRequest, {
  foreignKey: 'assignedSolverId',
  as: 'assignedRequests'
});

SupportTicket.hasOne(UserRequest, {
  foreignKey: 'convertedTicketId',
  as: 'sourceRequest'
});

// Solver Profile associations
SolverProfile.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user'
});

User.hasOne(SolverProfile, {
  foreignKey: 'userId',
  as: 'solverProfile'
});

// Solver Submission associations
SolverSubmission.belongsTo(User, {
  foreignKey: 'assignedTo',
  as: 'assignedAgent'
});

User.hasMany(SolverSubmission, {
  foreignKey: 'assignedTo',
  as: 'assignedSolverRequests'
});

// Export all models and sequelize instance
module.exports = {
  sequelize,
  User,
  Video,
  Blog,
  Product,
  Service,
  GlobalSettings,
  SiteSettings,
  Setting,
  SyncState,
  TicketMessage,
  TicketAuditLog,
  VideoSourceConfig,
  SupportTicket,
  SupportCategory,
  UserRequest,
  SolverProfile,
  SolverSubmission,
  Ad,
  Banner
};

// Initialize database
const initDatabase = async () => {
  try {
    // Test the connection
    await sequelize.authenticate();
    console.log('✅ MySQL database connection has been established successfully.');
    
    // Sync all models (without alter to avoid backup table issues)
    await sequelize.sync({ force: false });
    console.log('✅ All MySQL models have been synchronized successfully.');
    
    // Create default admin user if none exists
    const adminExists = await User.findOne({ where: { role: 'admin' } });
    if (!adminExists) {
      await User.create({
        name: 'Admin',
        username: 'admin',
        email: 'admin@test.com',
        password: 'admin123',
        role: 'admin',
        isActive: true,
        emailVerified: true
      });
      console.log('✅ Default admin user created.');
    }
    
    // Create default site settings if none exist
    const siteSettings = await SiteSettings.findOne();
    if (!siteSettings) {
      await SiteSettings.create({
        siteName: 'My Website',
        siteDescription: 'Welcome to our website',
        contactEmail: 'contact@example.com'
      });
      console.log('✅ Default site settings created.');
    }
    
    // Create some default global settings
    const defaultSettings = [
      {
        key: 'site_maintenance',
        value: 'false',
        type: 'boolean',
        description: 'Enable/disable site maintenance mode',
        category: 'general',
        isPublic: true
      },
      {
        key: 'max_upload_size',
        value: '5242880',
        type: 'number',
        description: 'Maximum file upload size in bytes',
        category: 'uploads',
        isPublic: false
      },
      {
        key: 'videos_per_page',
        value: '12',
        type: 'number',
        description: 'Number of videos to display per page',
        category: 'videos',
        isPublic: true
      },
      {
        key: 'blogs_per_page',
        value: '10',
        type: 'number',
        description: 'Number of blog posts to display per page',
        category: 'blogs',
        isPublic: true
      },
      {
        key: 'products_per_page',
        value: '16',
        type: 'number',
        description: 'Number of products to display per page',
        category: 'products',
        isPublic: true
      },
      {
        key: 'enable_comments',
        value: 'true',
        type: 'boolean',
        description: 'Enable comments on blog posts',
        category: 'blogs',
        isPublic: true
      },
      {
        key: 'enable_chat',
        value: 'true',
        type: 'boolean',
        description: 'Enable chat widget',
        category: 'chat',
        isPublic: true
      }
    ];
    
    for (const setting of defaultSettings) {
      const exists = await GlobalSettings.findOne({ where: { key: setting.key } });
      if (!exists) {
        await GlobalSettings.create(setting);
      }
    }
    console.log('✅ Default global settings created.');
    
    // Create default support categories if none exist
    const categoriesCount = await SupportCategory.count();
    if (categoriesCount === 0) {
      const defaultCategories = [
        {
          name: 'Technical Support',
          description: 'Technical issues, bugs, and troubleshooting',
          icon: 'wrench',
          color: '#3B82F6',
          displayOrder: 1,
          slaHours: 24
        },
        {
          name: 'Account & Billing',
          description: 'Account access, billing, and subscription issues',
          icon: 'credit-card',
          color: '#10B981',
          displayOrder: 2,
          slaHours: 48
        },
        {
          name: 'Feature Request',
          description: 'New feature suggestions and improvements',
          icon: 'lightbulb',
          color: '#F59E0B',
          displayOrder: 3,
          slaHours: 72
        },
        {
          name: 'General Inquiry',
          description: 'General questions and information requests',
          icon: 'question-circle',
          color: '#6B7280',
          displayOrder: 4,
          slaHours: 48
        },
        {
          name: 'Bug Report',
          description: 'Software bugs and system errors',
          icon: 'bug',
          color: '#EF4444',
          displayOrder: 5,
          slaHours: 12
        },
        {
          name: 'Content Issue',
          description: 'Issues with videos, blogs, or other content',
          icon: 'file-alt',
          color: '#8B5CF6',
          displayOrder: 6,
          slaHours: 36
        }
      ];
      
      for (const category of defaultCategories) {
        await SupportCategory.create(category);
      }
      console.log('✅ Default support categories created.');
    }
    
    console.log('🚀 MySQL database initialization completed successfully!');
    
  } catch (error) {
    console.error('❌ Unable to initialize MySQL database:', error);
    throw error;
  }
};

// Export initialization function
module.exports.initDatabase = initDatabase;