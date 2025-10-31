const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const SiteSettings = sequelize.define('SiteSettings', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  siteName: {
    type: DataTypes.STRING(200),
    defaultValue: 'My Website',
    allowNull: false
  },
  siteDescription: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  siteKeywords: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  logo: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  favicon: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  primaryColor: {
    type: DataTypes.STRING(7),
    defaultValue: '#007bff'
  },
  secondaryColor: {
    type: DataTypes.STRING(7),
    defaultValue: '#6c757d'
  },
  accentColor: {
    type: DataTypes.STRING(7),
    defaultValue: '#28a745'
  },
  fontFamily: {
    type: DataTypes.STRING(100),
    defaultValue: 'Inter, sans-serif'
  },
  headerScript: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Scripts to include in HTML head'
  },
  footerScript: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'Scripts to include before closing body tag'
  },
  googleAnalyticsId: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  facebookPixelId: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  contactEmail: {
    type: DataTypes.STRING(100),
    allowNull: true,
    validate: {
      isEmail: {
        msg: 'Please provide a valid email address'
      }
    }
  },
  contactPhone: {
    type: DataTypes.STRING(20),
    allowNull: true
  },
  contactAddress: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  socialLinks: {
    type: DataTypes.JSON,
    defaultValue: {}
  },
  maintenanceMode: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  maintenanceMessage: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  allowRegistration: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  requireEmailVerification: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  maxFileUploadSize: {
    type: DataTypes.INTEGER,
    defaultValue: 5242880,
    comment: 'Maximum file upload size in bytes (default 5MB)'
  },
  allowedFileTypes: {
    type: DataTypes.JSON,
    defaultValue: ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc', 'docx']
  },
  timezone: {
    type: DataTypes.STRING(50),
    defaultValue: 'UTC'
  },
  currency: {
    type: DataTypes.STRING(3),
    defaultValue: 'USD'
  },
  currencySymbol: {
    type: DataTypes.STRING(10),
    defaultValue: '$'
  },
  dateFormat: {
    type: DataTypes.STRING(20),
    defaultValue: 'YYYY-MM-DD'
  },
  timeFormat: {
    type: DataTypes.STRING(10),
    defaultValue: 'HH:mm'
  },
  itemsPerPage: {
    type: DataTypes.INTEGER,
    defaultValue: 10,
    validate: {
      min: {
        args: [1],
        msg: 'Items per page must be at least 1'
      },
      max: {
        args: [100],
        msg: 'Items per page cannot exceed 100'
      }
    }
  },
  enableComments: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  moderateComments: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  enableNewsletter: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  newsletterProvider: {
    type: DataTypes.ENUM('mailchimp', 'sendgrid', 'custom'),
    allowNull: true
  },
  newsletterApiKey: {
    type: DataTypes.STRING(200),
    allowNull: true
  },
  enableNotifications: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  enableChatWidget: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  chatWidgetPosition: {
    type: DataTypes.ENUM('bottom-right', 'bottom-left', 'top-right', 'top-left'),
    defaultValue: 'bottom-right'
  },
  enableCookieConsent: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  cookieConsentMessage: {
    type: DataTypes.TEXT,
    defaultValue: 'This website uses cookies to improve your experience.'
  },
  privacyPolicyUrl: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  termsOfServiceUrl: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  copyrightText: {
    type: DataTypes.STRING(300),
    allowNull: true
  },
  customCss: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  customJs: {
    type: DataTypes.TEXT,
    allowNull: true
  }
}, {
  tableName: 'site_settings',
  timestamps: true
});

// Static method to get current settings (there should only be one record)
SiteSettings.getCurrent = async function() {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create({});
  }
  return settings;
};

// Static method to update settings
SiteSettings.updateSettings = async function(updates) {
  let settings = await this.getCurrent();
  Object.assign(settings, updates);
  await settings.save();
  return settings;
};

module.exports = SiteSettings;