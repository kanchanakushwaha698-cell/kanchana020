const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const VideoSourceConfig = sequelize.define('VideoSourceConfig', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
    validate: {
      notEmpty: {
        msg: 'Config name is required'
      }
    }
  },
  platform: {
    type: DataTypes.ENUM('youtube', 'vimeo', 'facebook', 'instagram', 'tiktok', 'twitter', 'custom'),
    allowNull: false
  },
  apiKey: {
    type: DataTypes.STRING(200),
    allowNull: true
  },
  apiSecret: {
    type: DataTypes.STRING(200),
    allowNull: true
  },
  accessToken: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  refreshToken: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  channelId: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  channelName: {
    type: DataTypes.STRING(200),
    allowNull: true
  },
  baseUrl: {
    type: DataTypes.STRING(500),
    allowNull: true,
    validate: {
      isUrl: {
        msg: 'Base URL must be valid'
      }
    }
  },
  webhookUrl: {
    type: DataTypes.STRING(500),
    allowNull: true,
    validate: {
      isUrl: {
        msg: 'Webhook URL must be valid'
      }
    }
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  autoSync: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    comment: 'Whether to automatically sync new videos'
  },
  syncInterval: {
    type: DataTypes.INTEGER,
    defaultValue: 3600,
    comment: 'Sync interval in seconds'
  },
  lastSyncAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  nextSyncAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  rateLimitPerHour: {
    type: DataTypes.INTEGER,
    defaultValue: 1000,
    comment: 'API rate limit per hour'
  },
  currentHourRequests: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  lastRequestAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  config: {
    type: DataTypes.JSON,
    defaultValue: {},
    comment: 'Platform-specific configuration'
  },
  filters: {
    type: DataTypes.JSON,
    defaultValue: {},
    comment: 'Filters for importing videos'
  },
  mapping: {
    type: DataTypes.JSON,
    defaultValue: {},
    comment: 'Field mapping configuration'
  },
  errorCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  lastError: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  lastErrorAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  maxErrors: {
    type: DataTypes.INTEGER,
    defaultValue: 10,
    comment: 'Max errors before disabling'
  },
  totalVideosSynced: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  totalSyncRuns: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  avgSyncDuration: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: 'Average sync duration in seconds'
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  lastModifiedBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id'
    }
  }
}, {
  tableName: 'video_source_configs',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['name']
    },
    {
      fields: ['platform']
    },
    {
      fields: ['isActive']
    },
    {
      fields: ['autoSync']
    },
    {
      fields: ['nextSyncAt']
    },
    {
      fields: ['createdBy']
    }
  ],
  hooks: {
    beforeUpdate: (config) => {
      // Calculate next sync time if sync interval changed
      if (config.changed('syncInterval') && config.autoSync) {
        config.nextSyncAt = new Date(Date.now() + (config.syncInterval * 1000));
      }
      
      // Reset error count if config is being fixed
      if (config.changed('apiKey') || config.changed('accessToken')) {
        config.errorCount = 0;
        config.lastError = null;
        config.lastErrorAt = null;
      }
    }
  }
});

// Instance method to check if rate limit is exceeded
VideoSourceConfig.prototype.isRateLimited = function() {
  const hourAgo = new Date(Date.now() - 3600000);
  if (this.lastRequestAt && this.lastRequestAt < hourAgo) {
    this.currentHourRequests = 0;
  }
  return this.currentHourRequests >= this.rateLimitPerHour;
};

// Instance method to record API request
VideoSourceConfig.prototype.recordRequest = function() {
  const hourAgo = new Date(Date.now() - 3600000);
  if (this.lastRequestAt && this.lastRequestAt < hourAgo) {
    this.currentHourRequests = 1;
  } else {
    this.currentHourRequests += 1;
  }
  this.lastRequestAt = new Date();
  return this.save({ validate: false });
};

// Instance method to record sync completion
VideoSourceConfig.prototype.recordSyncCompletion = function(videoCount = 0, duration = 0) {
  this.lastSyncAt = new Date();
  this.totalSyncRuns += 1;
  this.totalVideosSynced += videoCount;
  
  // Calculate average sync duration
  if (duration > 0) {
    const totalDuration = (this.avgSyncDuration * (this.totalSyncRuns - 1)) + duration;
    this.avgSyncDuration = Math.round(totalDuration / this.totalSyncRuns);
  }
  
  // Set next sync time
  if (this.autoSync) {
    this.nextSyncAt = new Date(Date.now() + (this.syncInterval * 1000));
  }
  
  return this.save({ validate: false });
};

// Instance method to record error
VideoSourceConfig.prototype.recordError = function(error) {
  this.errorCount += 1;
  this.lastError = error;
  this.lastErrorAt = new Date();
  
  // Disable if too many errors
  if (this.errorCount >= this.maxErrors) {
    this.isActive = false;
    this.autoSync = false;
  }
  
  return this.save({ validate: false });
};

// Static method to get configs ready for sync
VideoSourceConfig.getReadyForSync = function() {
  const { Op } = require('sequelize');
  
  return this.findAll({
    where: {
      isActive: true,
      autoSync: true,
      [Op.or]: [
        { nextSyncAt: null },
        { nextSyncAt: { [Op.lte]: new Date() } }
      ]
    },
    order: [['nextSyncAt', 'ASC']]
  });
};

// Static method to get by platform
VideoSourceConfig.getByPlatform = function(platform) {
  return this.findAll({
    where: { 
      platform,
      isActive: true 
    },
    order: [['name', 'ASC']]
  });
};

// Instance method to test connection
VideoSourceConfig.prototype.testConnection = async function() {
  // This would implement platform-specific connection testing
  // For now, just return a placeholder
  return {
    success: true,
    message: 'Connection test not implemented for this platform',
    timestamp: new Date()
  };
};

module.exports = VideoSourceConfig;