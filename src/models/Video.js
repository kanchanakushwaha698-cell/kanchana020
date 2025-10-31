const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Video = sequelize.define('Video', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  source: {
    type: DataTypes.ENUM('facebook', 'instagram', 'youtube', 'unknown'),
    allowNull: false
  },
  sourceId: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  url: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  title: {
    type: DataTypes.STRING(500),
    defaultValue: ''
  },
  description: {
    type: DataTypes.TEXT,
    defaultValue: ''
  },
  thumbnailUrl: {
    type: DataTypes.TEXT,
    defaultValue: ''
  },
  permalinkUrl: {
    type: DataTypes.TEXT,
    defaultValue: ''
  },
  embedHtml: {
    type: DataTypes.TEXT,
    defaultValue: ''
  },
  publishedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  durationSeconds: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  isVisible: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  tags: {
    type: DataTypes.JSON,
    defaultValue: []
  },
  hash: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  sortOrder: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  tableName: 'videos',
  timestamps: true,
  indexes: [
    {
      fields: ['source']
    },
    {
      unique: true,
      fields: ['source', 'sourceId'],
      where: {
        sourceId: {
          [require('sequelize').Op.ne]: null
        }
      }
    },
    {
      unique: true,
      fields: ['url']
    },
    {
      fields: ['publishedAt']
    },
    {
      fields: ['isVisible']
    },
    {
      fields: ['hash']
    },
    {
      fields: ['sortOrder']
    }
  ]
});

module.exports = Video;