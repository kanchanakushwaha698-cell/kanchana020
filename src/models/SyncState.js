const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SyncState = sequelize.define('SyncState', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  entityType: {
    type: DataTypes.ENUM('videos', 'blogs', 'products', 'users', 'settings'),
    allowNull: false
  },
  entityId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: 'ID of the specific entity, null for global syncs'
  },
  syncType: {
    type: DataTypes.ENUM('full', 'incremental', 'partial'),
    defaultValue: 'incremental'
  },
  status: {
    type: DataTypes.ENUM('pending', 'in_progress', 'completed', 'failed', 'cancelled'),
    defaultValue: 'pending'
  },
  source: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: 'Source system/service name'
  },
  destination: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: 'Destination system/service name'
  },
  syncData: {
    type: DataTypes.JSON,
    defaultValue: {},
    comment: 'Data being synced'
  },
  metadata: {
    type: DataTypes.JSON,
    defaultValue: {},
    comment: 'Additional sync metadata'
  },
  error: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Error message if sync failed'
  },
  startedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  completedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  progress: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    validate: {
      min: {
        args: [0],
        msg: 'Progress must be at least 0'
      },
      max: {
        args: [100],
        msg: 'Progress cannot exceed 100'
      }
    }
  },
  retryCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  maxRetries: {
    type: DataTypes.INTEGER,
    defaultValue: 3
  },
  priority: {
    type: DataTypes.ENUM('low', 'normal', 'high', 'urgent'),
    defaultValue: 'normal'
  },
  scheduledFor: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: 'When the sync should be executed'
  },
  triggeredBy: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'users',
      key: 'id'
    },
    comment: 'User who triggered the sync'
  }
}, {
  tableName: 'sync_states',
  timestamps: true,
  indexes: [
    {
      fields: ['entityType']
    },
    {
      fields: ['entityId']
    },
    {
      fields: ['status']
    },
    {
      fields: ['source']
    },
    {
      fields: ['destination']
    },
    {
      fields: ['priority']
    },
    {
      fields: ['scheduledFor']
    },
    {
      fields: ['createdAt']
    }
  ]
});

// Instance method to mark sync as started
SyncState.prototype.markAsStarted = function() {
  this.status = 'in_progress';
  this.startedAt = new Date();
  return this.save();
};

// Instance method to mark sync as completed
SyncState.prototype.markAsCompleted = function(syncData = null) {
  this.status = 'completed';
  this.completedAt = new Date();
  this.progress = 100;
  if (syncData) {
    this.syncData = syncData;
  }
  return this.save();
};

// Instance method to mark sync as failed
SyncState.prototype.markAsFailed = function(error) {
  this.status = 'failed';
  this.error = error;
  this.retryCount += 1;
  return this.save();
};

// Instance method to update progress
SyncState.prototype.updateProgress = function(progress, metadata = null) {
  this.progress = Math.min(100, Math.max(0, progress));
  if (metadata) {
    this.metadata = { ...this.metadata, ...metadata };
  }
  return this.save();
};

// Static method to get pending syncs
SyncState.getPending = function(limit = 10) {
  return this.findAll({
    where: { 
      status: 'pending',
      scheduledFor: {
        [require('sequelize').Op.lte]: new Date()
      }
    },
    order: [['priority', 'DESC'], ['createdAt', 'ASC']],
    limit
  });
};

// Static method to cleanup old sync records
SyncState.cleanup = function(daysOld = 30) {
  const { Op } = require('sequelize');
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);
  
  return this.destroy({
    where: {
      status: ['completed', 'failed', 'cancelled'],
      completedAt: {
        [Op.lt]: cutoffDate
      }
    }
  });
};

module.exports = SyncState;