const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const GlobalSettings = sequelize.define('GlobalSettings', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  key: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
    validate: {
      notEmpty: {
        msg: 'Settings key is required'
      }
    }
  },
  value: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  type: {
    type: DataTypes.ENUM('string', 'number', 'boolean', 'json', 'array'),
    defaultValue: 'string'
  },
  description: {
    type: DataTypes.STRING(300),
    allowNull: true
  },
  category: {
    type: DataTypes.STRING(100),
    defaultValue: 'general',
    allowNull: false
  },
  isPublic: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    comment: 'Whether this setting can be accessed by frontend'
  },
  isEditable: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: 'Whether this setting can be modified'
  },
  defaultValue: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  validation: {
    type: DataTypes.JSON,
    defaultValue: {},
    comment: 'Validation rules for the setting value'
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
  tableName: 'global_settings',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['key']
    },
    {
      fields: ['category']
    },
    {
      fields: ['isPublic']
    },
    {
      fields: ['isEditable']
    }
  ]
});

// Instance method to get parsed value
GlobalSettings.prototype.getParsedValue = function() {
  if (!this.value) return null;
  
  switch (this.type) {
    case 'boolean':
      return this.value === 'true' || this.value === '1';
    case 'number':
      return parseFloat(this.value);
    case 'json':
    case 'array':
      try {
        return JSON.parse(this.value);
      } catch (e) {
        return null;
      }
    default:
      return this.value;
  }
};

// Static method to get setting by key
GlobalSettings.getSetting = async function(key, defaultValue = null) {
  try {
    const setting = await this.findOne({ where: { key } });
    if (!setting) {
      // Return default value without auto-creating
      return defaultValue;
    }
    return setting.getParsedValue();
  } catch (error) {
    console.error(`Error getting setting ${key}:`, error);
    return defaultValue;
  }
};

// Static method to set setting
GlobalSettings.setSetting = async function(key, value, userId = null) {
  let stringValue = value;
  let valueType = 'string';
  
  if (typeof value === 'object') {
    stringValue = JSON.stringify(value);
    valueType = Array.isArray(value) ? 'array' : 'json';
  } else if (typeof value === 'boolean') {
    stringValue = value.toString();
    valueType = 'boolean';
  } else if (typeof value === 'number') {
    stringValue = value.toString();
    valueType = 'number';
  }
  
  const [setting, created] = await this.findOrCreate({
    where: { key },
    defaults: {
      key,
      value: stringValue,
      type: valueType,
      lastModifiedBy: userId,
      isPublic: true // Social media settings should be public
    }
  });
  
  if (!created) {
    setting.value = stringValue;
    setting.type = valueType;
    setting.lastModifiedBy = userId;
    await setting.save();
  }
  
  return setting;
};

// Static method to get public settings
GlobalSettings.getPublicSettings = function() {
  return this.findAll({
    where: { isPublic: true },
    attributes: ['key', 'value', 'type', 'category']
  });
};

// Static method to get settings by category
GlobalSettings.getByCategory = function(category) {
  return this.findAll({
    where: { category },
    order: [['key', 'ASC']]
  });
};

module.exports = GlobalSettings;