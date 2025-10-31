// SupportCategory.js - Service categories for support ticket classification
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const SupportCategory = sequelize.define('SupportCategory', {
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
          msg: 'Category name is required'
        }
      }
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    icon: {
      type: DataTypes.STRING(50),
      allowNull: true,
      defaultValue: 'tool'
    },
    color: {
      type: DataTypes.STRING(20),
      allowNull: true,
      defaultValue: '#6B7280'
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    },
    displayOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    autoAssignRules: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: null,
      comment: 'Auto-assignment rules for tickets in this category'
    },
    slaHours: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 48,
      comment: 'Default SLA in hours for this category'
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: {}
    }
  }, {
    tableName: 'support_categories',
    timestamps: true,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['name']
      },
      {
        fields: ['is_active', 'display_order']
      }
    ]
  });

  return SupportCategory;
};
