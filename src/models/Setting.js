const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Setting = sequelize.define('Setting', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  key: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true,
    comment: 'Unique key for the setting (e.g., footer_settings, header_settings)'
  },
  value: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'JSON string or plain text value for the setting'
  },
  description: {
    type: DataTypes.STRING(500),
    allowNull: true,
    comment: 'Optional description of what this setting does'
  }
}, {
  tableName: 'settings',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['key']
    }
  ]
});

// Static method to get a setting by key
Setting.get = async function(key, defaultValue = null) {
  try {
    const setting = await this.findOne({ where: { key } });
    if (!setting) {
      return defaultValue;
    }
    
    // Try to parse as JSON, if it fails return as string
    try {
      return JSON.parse(setting.value);
    } catch {
      return setting.value;
    }
  } catch (error) {
    console.error(`Error getting setting ${key}:`, error);
    return defaultValue;
  }
};

// Static method to set a setting by key
Setting.set = async function(key, value, description = null) {
  try {
    // Convert value to JSON string if it's an object
    const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
    
    const [setting, created] = await this.findOrCreate({
      where: { key },
      defaults: {
        value: stringValue,
        description
      }
    });
    
    if (!created) {
      setting.value = stringValue;
      if (description) {
        setting.description = description;
      }
      await setting.save();
    }
    
    return setting;
  } catch (error) {
    console.error(`Error setting ${key}:`, error);
    throw error;
  }
};

// Static method to delete a setting by key
Setting.remove = async function(key) {
  try {
    const deleted = await this.destroy({ where: { key } });
    return deleted > 0;
  } catch (error) {
    console.error(`Error removing setting ${key}:`, error);
    return false;
  }
};

module.exports = Setting;
