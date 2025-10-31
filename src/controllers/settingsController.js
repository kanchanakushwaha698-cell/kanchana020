const { validationResult } = require('express-validator');
const GlobalSettings = require('../models/GlobalSettings');
const { emitSettingsUpdate, invalidateCache } = require('../utils/eventBus');

/**
 * Get Global Settings
 * GET /api/settings
 */
const getGlobalSettings = async (req, res) => {
  try {
    // Support ETags for caching
    const settings = await GlobalSettings.findAll();
    
    // Convert array to object for easier frontend consumption
    const settingsObject = {};
    settings.forEach(setting => {
      settingsObject[setting.key] = {
        value: setting.value,
        type: setting.type,
        description: setting.description,
        category: setting.category,
        isPublic: setting.isPublic
      };
    });
    
    // Create etag based on all settings
    const etag = `"settings-${Date.now()}"`;
    
    // Check if client has current version
    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
    
    res.set('ETag', etag);
    res.set('Cache-Control', 'public, max-age=300'); // 5 minutes
    
    res.status(200).json({
      success: true,
      data: settingsObject,
      count: settings.length,
      lastModified: new Date().toISOString()
    });

  } catch (error) {
    console.error('Get global settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get global settings'
    });
  }
};

/**
 * Get Public Structured Settings
 * GET /api/settings/public
 * Returns a frontend-ready structured object without requiring auth
 */
const getPublicStructuredSettings = async (req, res) => {
  try {
    // Fetch all settings (we will only expose safe fields)
    const settings = await GlobalSettings.findAll();

    // Map key -> raw value for easier composition
    const settingsMap = {};
    settings.forEach((s) => {
      settingsMap[s.key] = s.value;
    });

    // Parse compound JSON settings
    const socialLinks = settingsMap.social_links ? (() => { try { return JSON.parse(settingsMap.social_links); } catch { return {}; } })() : {};

    // Build a safe, structured response (aligns with /api/admin/settings shape)
    const structured = {
      siteName: settingsMap.site_name || 'Product Platform',
      siteDescription: settingsMap.site_description || 'A modern platform for products and services',
      // Do not expose admin email publicly
      maintenanceMode: settingsMap.site_maintenance === 'true',
      allowRegistration: settingsMap.allow_registration !== 'false',
      emailNotifications: settingsMap.email_notifications !== 'false',
      socialLinks: {
        facebook: socialLinks.facebook || '',
        twitter: socialLinks.twitter || '',
        instagram: socialLinks.instagram || '',
        youtube: socialLinks.youtube || '',
        telegram: socialLinks.telegram || '',
        whatsapp: socialLinks.whatsapp || ''
      },
      ui: {
        theme: settingsMap.theme || 'light',
        primaryColor: settingsMap.primary_color || '#3b82f6',
        accentColor: settingsMap.accent_color || '#8b5cf6',
        showParticles: settingsMap.show_particles !== 'false',
        showFloatingBubbles: settingsMap.show_floating_bubbles !== 'false',
        showFooter: settingsMap.show_footer !== 'false'
      },
      seo: {
        metaTitle: settingsMap.meta_title || '',
        metaDescription: settingsMap.meta_description || '',
        keywords: settingsMap.keywords || '',
        googleAnalyticsId: settingsMap.google_analytics_id || '',
        facebookPixelId: settingsMap.facebook_pixel_id || ''
      },
      api: {
        // Do NOT expose API keys in public response
        youtubeApiKey: '',
        facebookAccessToken: '',
        instagramAccessToken: '',
        openaiApiKey: ''
      }
    };

    res.set('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
    res.status(200).json({
      success: true,
      settings: structured,
      lastModified: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get public structured settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get public settings'
    });
  }
};

/**
 * Update Global Settings
 * PUT /api/admin/settings
 */
const updateGlobalSettings = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        details: errors.array()
      });
    }

    const updateData = req.body;
    const userId = req.user.id;

    // Get current settings for change detection
    const currentSettings = await GlobalSettings.getCurrent();
    const currentData = currentSettings.toObject();

    // Update settings
    const updatedSettings = await GlobalSettings.updateSettings(updateData, userId);

    // Detect changes for event emission
    const changes = {};
    Object.keys(updateData).forEach(key => {
      if (JSON.stringify(currentData[key]) !== JSON.stringify(updateData[key])) {
        changes[key] = {
          from: currentData[key],
          to: updateData[key]
        };
      }
    });

    // Emit events for real-time updates
    emitSettingsUpdate(updatedSettings, userId, changes);

    res.status(200).json({
      success: true,
      message: 'Global settings updated successfully',
      data: updatedSettings,
      version: updatedSettings.version,
      changes: Object.keys(changes)
    });

  } catch (error) {
    console.error('Update global settings error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Only one global settings document is allowed'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update global settings'
    });
  }
};

/**
 * Get Settings by Section
 * GET /api/settings/:section
 */
const getSettingsSection = async (req, res) => {
  try {
    const { section } = req.params;
    const settings = await GlobalSettings.getCurrent();
    
    if (!settings[section]) {
      return res.status(404).json({
        success: false,
        message: `Settings section '${section}' not found`
      });
    }

    const etag = `"${settings._id}-${settings.version}-${section}"`;
    
    if (req.headers['if-none-match'] === etag) {
      return res.status(304).end();
    }
    
    res.set('ETag', etag);
    res.set('Cache-Control', 'public, max-age=600'); // 10 minutes for sections
    
    res.status(200).json({
      success: true,
      data: settings[section],
      section,
      version: settings.version
    });

  } catch (error) {
    console.error('Get settings section error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get settings section'
    });
  }
};

/**
 * Update Settings Section
 * PATCH /api/admin/settings/:section
 */
const updateSettingsSection = async (req, res) => {
  try {
    const { section } = req.params;
    const updateData = req.body;
    const userId = req.user.id;

    const currentSettings = await GlobalSettings.getCurrent();
    
    if (!currentSettings[section]) {
      return res.status(404).json({
        success: false,
        message: `Settings section '${section}' not found`
      });
    }

    // Prepare full update with only the section changed
    const fullUpdate = currentSettings.toObject();
    fullUpdate[section] = { ...fullUpdate[section], ...updateData };

    const updatedSettings = await GlobalSettings.updateSettings(fullUpdate, userId);

    // Emit specific section update
    emitSettingsUpdate(updatedSettings, userId, { [section]: updateData });

    res.status(200).json({
      success: true,
      message: `Settings section '${section}' updated successfully`,
      data: updatedSettings[section],
      version: updatedSettings.version
    });

  } catch (error) {
    console.error('Update settings section error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update settings section'
    });
  }
};

/**
 * Reset Settings to Default
 * POST /api/admin/settings/reset
 */
const resetGlobalSettings = async (req, res) => {
  try {
    const { section } = req.body;
    const userId = req.user.id;

    if (section) {
      // Reset specific section
      const currentSettings = await GlobalSettings.getCurrent();
      const fullUpdate = currentSettings.toObject();
      
      // Get default values for the section
      const defaultSettings = new GlobalSettings();
      fullUpdate[section] = defaultSettings[section];

      const updatedSettings = await GlobalSettings.updateSettings(fullUpdate, userId);
      
      emitSettingsUpdate(updatedSettings, userId, { [`${section}_reset`]: true });

      res.status(200).json({
        success: true,
        message: `Settings section '${section}' reset to defaults`,
        data: updatedSettings[section]
      });
    } else {
      // Reset all settings
      await GlobalSettings.deleteMany({}); // Remove current settings
      const newSettings = await GlobalSettings.getCurrent(); // This will create defaults
      
      emitSettingsUpdate(newSettings, userId, { full_reset: true });

      res.status(200).json({
        success: true,
        message: 'All settings reset to defaults',
        data: newSettings
      });
    }

  } catch (error) {
    console.error('Reset settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset settings'
    });
  }
};

/**
 * Get Settings Schema/Structure
 * GET /api/admin/settings/schema
 */
const getSettingsSchema = async (req, res) => {
  try {
    const schema = GlobalSettings.schema.obj;
    
    // Transform mongoose schema to a more client-friendly format
    const clientSchema = {};
    
    Object.keys(schema).forEach(key => {
      if (key !== '__v' && key !== '_id') {
        clientSchema[key] = extractFieldInfo(schema[key]);
      }
    });

    res.status(200).json({
      success: true,
      data: clientSchema
    });

  } catch (error) {
    console.error('Get settings schema error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get settings schema'
    });
  }
};

// Helper function to extract field information
const extractFieldInfo = (field) => {
  if (field.type) {
    const info = {
      type: field.type.name || field.type,
      required: field.required || false,
      default: field.default
    };

    if (field.enum) info.enum = field.enum;
    if (field.min) info.min = field.min;
    if (field.max) info.max = field.max;
    if (field.minlength) info.minlength = field.minlength;
    if (field.maxlength) info.maxlength = field.maxlength;
    if (field.validate) info.hasValidation = true;

    return info;
  } else if (typeof field === 'object') {
    const nestedInfo = {};
    Object.keys(field).forEach(nestedKey => {
      nestedInfo[nestedKey] = extractFieldInfo(field[nestedKey]);
    });
    return { type: 'Object', properties: nestedInfo };
  }

  return { type: 'Mixed' };
};

/**
 * Export Settings Backup
 * GET /api/admin/settings/export
 */
const exportSettings = async (req, res) => {
  try {
    const settings = await GlobalSettings.getCurrent();
    const backup = {
      exportDate: new Date().toISOString(),
      version: settings.version,
      settings: settings.toObject()
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="ram-settings-backup-${Date.now()}.json"`);
    
    res.status(200).json(backup);

  } catch (error) {
    console.error('Export settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export settings'
    });
  }
};

/**
 * Import Settings from Backup
 * POST /api/admin/settings/import
 */
const importSettings = async (req, res) => {
  try {
    const { settings: importData, overwrite = false } = req.body;
    const userId = req.user.id;

    if (!importData) {
      return res.status(400).json({
        success: false,
        message: 'No settings data provided'
      });
    }

    const currentSettings = await GlobalSettings.getCurrent();
    
    let updateData;
    if (overwrite) {
      // Complete replacement
      updateData = { ...importData, lastModifiedBy: userId };
    } else {
      // Merge with existing
      updateData = { ...currentSettings.toObject(), ...importData, lastModifiedBy: userId };
    }

    const updatedSettings = await GlobalSettings.updateSettings(updateData, userId);
    
    emitSettingsUpdate(updatedSettings, userId, { imported: true, overwrite });

    res.status(200).json({
      success: true,
      message: 'Settings imported successfully',
      data: updatedSettings,
      version: updatedSettings.version
    });

  } catch (error) {
    console.error('Import settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to import settings'
    });
  }
};

module.exports = {
  getGlobalSettings,
  updateGlobalSettings,
  getSettingsSection,
  updateSettingsSection,
  resetGlobalSettings,
  getSettingsSchema,
  exportSettings,
  importSettings,
  getPublicStructuredSettings
};