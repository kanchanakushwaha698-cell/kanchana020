const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Ad = sequelize.define('Ad', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  slot: {
    type: DataTypes.STRING(50),
    allowNull: false,
    comment: 'Ad slot position: sidebar, inline, header, footer, banner, etc.'
  },
  provider: {
    type: DataTypes.STRING(100),
    allowNull: false,
    defaultValue: 'custom',
    comment: 'Ad provider: Google AdSense, custom, etc.'
  },
  code: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Ad code snippet or reference (optional for Google AdSense)'
  },
  clientId: {
    type: DataTypes.STRING(255),
    allowNull: true,
    comment: 'Google AdSense client ID (ca-pub-XXXXX)'
  },
  slotId: {
    type: DataTypes.STRING(255),
    allowNull: true,
    comment: 'Google AdSense slot ID'
  },
  active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: 'Whether the ad is active'
  },
  displayPages: {
    type: DataTypes.JSON,
    allowNull: true,
    comment: 'Array of page names where this ad should display'
  },
  priority: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: 'Display priority (higher = shown first)'
  }
}, {
  tableName: 'ads',
  timestamps: true,
  indexes: [
    {
      fields: ['slot']
    },
    {
      fields: ['active']
    },
    {
      fields: ['priority']
    }
  ]
});

module.exports = Ad;
