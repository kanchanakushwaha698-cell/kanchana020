const { DataTypes } = require('sequelize');
const { sequelize } = require('./mysql');

const Banner = sequelize.define('Banner', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
    comment: 'Banner title for identification'
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Banner description text displayed below title'
  },
  placement: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'hero',
    comment: 'Where to display: hero, top, sidebar, footer'
  },
  imageUrl: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: 'Primary image URL (backward compatibility)'
  },
  imageUrls: {
    type: DataTypes.JSON,
    allowNull: true,
    defaultValue: [],
    comment: 'Array of image URLs for multiple images'
  },
  linkUrl: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: 'Where banner links to when clicked'
  },
  active: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: 'Whether banner is currently active'
  },
  displayOrder: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: 'Display order for sorting'
  },
  startDate: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: 'When banner should start showing'
  },
  endDate: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: 'When banner should stop showing'
  },
  clickCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: 'Number of times banner was clicked'
  },
  impressionCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: 'Number of times banner was shown'
  }
}, {
  tableName: 'banners',
  timestamps: true,
  indexes: [
    {
      fields: ['placement']
    },
    {
      fields: ['active']
    },
    {
      fields: ['displayOrder']
    }
  ]
});

module.exports = Banner;
