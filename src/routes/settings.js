const express = require('express');
const router = express.Router();
const {
  getGlobalSettings,
  updateGlobalSettings,
  getSettingsSection,
  updateSettingsSection,
  resetGlobalSettings,
  getSettingsSchema,
  exportSettings,
  importSettings,
  getPublicStructuredSettings
} = require('../controllers/settingsController');
const { authenticateToken, requirePermission, requireAnyPermission } = require('../middlewares/auth');
const { validateGlobalSettings } = require('../middlewares/validation');

// Public routes
router.get('/', getGlobalSettings);
router.get('/public', getPublicStructuredSettings);

// Social Links Management API (must come before generic :section route)
router.get('/social-links', async (req, res) => {
  try {
    const GlobalSettings = require('../models/GlobalSettings');
    
    // Get social links setting, returns {} if doesn't exist
    let socialLinksSetting = await GlobalSettings.getSetting('social_links', {});
    
    // Ensure it's an object
    if (typeof socialLinksSetting !== 'object' || socialLinksSetting === null) {
      socialLinksSetting = {};
    }
    
    // Return active social links
    const socialLinks = socialLinksSetting;
    const activePlatforms = [
      'facebook', 'instagram', 'instagram2', 'youtube', 'telegram', 'twitter', 
      'linkedin', 'whatsapp', 'pinterest', 'tiktok', 'snapchat', 'discord', 'reddit'
    ];
    
    const activeLinks = {};
    activePlatforms.forEach(platform => {
      if (socialLinks[platform] && socialLinks[platform].trim()) {
        activeLinks[platform] = {
          url: socialLinks[platform],
          isActive: true,
          platform: platform
        };
      }
    });
    
    // Version and ETag/Cache headers
    const version = Date.now();
    const etag = `"social-links-${version}"`;
    res.set('ETag', etag);
    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.status(200).json({
      success: true,
      data: activeLinks,
      lastModified: new Date().toISOString(),
      version,
      meta: {
        totalActive: Object.keys(activeLinks).length,
        availablePlatforms: activePlatforms
      }
    });
  } catch (error) {
    console.error('Get social links error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch social links',
      error: error.message
    });
  }
});

// Admin: Update Social Links (Protected Route)
router.put('/social-links',
  authenticateToken,
  // Allow admins or roles with either manage_settings or manage_content (e.g., editors)
  requireAnyPermission(['manage_settings', 'manage_content']),
  async (req, res) => {
    try {
      const { socialLinks, bulkUpdate = false } = req.body;
      // Guard against missing or invalid payload
      if (!socialLinks || typeof socialLinks !== 'object') {
        return res.status(400).json({
          success: false,
          message: 'Invalid socialLinks data provided'
        });
      }
      
      // Validation
      const allowedPlatforms = [
        'facebook', 'instagram', 'instagram2', 'youtube', 'telegram', 'twitter',
        'linkedin', 'whatsapp', 'pinterest', 'tiktok', 'snapchat', 'discord', 'reddit'
      ];
      
  const validatedLinks = {};
  const errors = [];
  const warnings = [];
      
      Object.keys(socialLinks).forEach(platform => {
        if (!allowedPlatforms.includes(platform)) {
          errors.push(`Invalid platform: ${platform}`);
          return;
        }
        // Normalize and trim URL string input
        const rawUrl = socialLinks[platform];
        let url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
        if (url) {
          // Auto-normalize missing protocol (assume https)
          if (!/^https?:\/\//i.test(url)) {
            url = `https://${url}`;
          }
          // Basic URL validation
          try {
            new URL(url);
            // Platform-specific validation (soft warnings, do not block save)
            if (platform === 'youtube' && !(url.includes('youtube.com') || url.includes('youtu.be'))) {
              warnings.push(`YouTube URL doesn't look standard: ${url}`);
            } else if (platform === 'facebook' && !url.includes('facebook.com')) {
              warnings.push(`Facebook URL doesn't look standard: ${url}`);
            } else if ((platform === 'instagram' || platform === 'instagram2') && !url.includes('instagram.com')) {
              warnings.push(`Instagram URL doesn't look standard: ${url}`);
            }
            // Always accept normalized URL
            validatedLinks[platform] = url;
          } catch (e) {
            errors.push(`Invalid URL for ${platform}: ${url}`);
          }
        }
      });
      
      if (errors.length > 0 && Object.keys(validatedLinks).length === 0) {
        // Only hard-fail if there is nothing to update at all
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors
        });
      }
      
      // Update settings
      const GlobalSettings = require('../models/GlobalSettings');
      const currentLinks = await GlobalSettings.getSetting('social_links', {});
      
      const updateData = bulkUpdate 
        ? validatedLinks
        : { ...currentLinks, ...validatedLinks };
        
      await GlobalSettings.setSetting('social_links', updateData, req.user.id);
      
      // Emit real-time update event
      const { emitSettingsUpdate } = require('../utils/eventBus');
      emitSettingsUpdate({ socialLinks: updateData }, req.user.id, { socialLinks: validatedLinks });
      
      res.status(200).json({
        success: true,
        message: 'Social links updated successfully',
        data: updateData,
        version: Date.now(),
        meta: {
          updatedBy: req.user.username,
          updatedAt: new Date().toISOString(),
          changedPlatforms: Object.keys(validatedLinks),
          warnings
        }
      });
      
    } catch (error) {
      console.error('Update social links error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update social links'
      });
    }
  }
);

// Social Followers Management API
router.get('/social-followers', async (req, res) => {
  try {
    const GlobalSettings = require('../models/GlobalSettings');
    
    // Get followers data, returns {} if doesn't exist
    let followersData = await GlobalSettings.getSetting('social_followers', {});
    
    // Ensure it's an object
    if (typeof followersData !== 'object' || followersData === null) {
      followersData = {};
    }
    
    // ETag/Cache headers
    const etag = `"followers-${Date.now()}"`;
    res.set('ETag', etag);
    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    
    res.status(200).json({
      success: true,
      data: followersData,
      lastModified: new Date().toISOString()
    });
  } catch (error) {
    console.error('Get social followers error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch social followers data',
      error: error.message
    });
  }
});

// Admin: Update Social Followers (Protected Route)
router.put('/social-followers',
  authenticateToken,
  // Allow admins or roles with either manage_settings or manage_content (e.g., editors)
  requireAnyPermission(['manage_settings', 'manage_content']),
  async (req, res) => {
    try {
      const { followers } = req.body;
      
      if (!followers || typeof followers !== 'object') {
        return res.status(400).json({
          success: false,
          message: 'Invalid followers data provided'
        });
      }
      
      // Update settings
      const GlobalSettings = require('../models/GlobalSettings');
      const currentFollowers = await GlobalSettings.getSetting('social_followers', {});
      
      const updateData = { ...currentFollowers, ...followers };
        
      await GlobalSettings.setSetting('social_followers', updateData, req.user.id);
      
      // Emit real-time update event
      const { emitSettingsUpdate } = require('../utils/eventBus');
      emitSettingsUpdate({ socialFollowers: updateData }, req.user.id, { socialFollowers: followers });
      
      res.status(200).json({
        success: true,
        message: 'Social followers data updated successfully',
        data: updateData,
        meta: {
          updatedBy: req.user.username,
          updatedAt: new Date().toISOString(),
          updatedPlatforms: Object.keys(followers)
        }
      });
      
    } catch (error) {
      console.error('Update social followers error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update social followers data'
      });
    }
  }
);

// Generic section route (must come after specific routes)
router.get('/:section', getSettingsSection);

// Admin protected routes
router.put('/', 
  authenticateToken, 
  requirePermission('manage_settings'), 
  validateGlobalSettings,
  updateGlobalSettings
);

router.patch('/:section', 
  authenticateToken, 
  requirePermission('manage_settings'),
  updateSettingsSection
);

router.post('/reset', 
  authenticateToken, 
  requirePermission('manage_settings'),
  resetGlobalSettings
);

router.get('/admin/schema', 
  authenticateToken, 
  requirePermission('manage_settings'),
  getSettingsSchema
);

router.get('/admin/export', 
  authenticateToken, 
  requirePermission('manage_settings'),
  exportSettings
);

router.post('/admin/import', 
  authenticateToken, 
  requirePermission('manage_settings'),
  importSettings
);

module.exports = router;
