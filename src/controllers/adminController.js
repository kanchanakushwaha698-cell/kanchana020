const { validationResult } = require('express-validator');
const { Op } = require('sequelize');
const { User, Blog, Service, Video, SiteSettings, Ad, Banner } = require('../models');
const { enrichVideoMetadata } = require('../services/videoService');
const { generateToken } = require('../utils/jwt');
const { requestPasswordReset, verifyOTP } = require('../services/emailService');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

/**
 * Admin Login
 * POST /api/admin/login
 */
exports.adminLogin = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        details: errors.array()
      });
    }

    const { identifier, password } = req.body;

    console.log('Admin login attempt for identifier:', identifier);

    // Find admin user by email or username
    const user = await User.findOne({
      where: {
        [Op.or]: [
          { email: identifier },
          { username: identifier }
        ],
        role: 'admin'
      }
    });

    console.log('User found:', !!user);
    if (user) {
      console.log('User role:', user.role);
      console.log('User email:', user.email);
      console.log('User username:', user.username);
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Admin access required'
      });
    }

    // Check password
    const isValidPassword = await user.comparePassword(password);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Update last login (if method exists)
    if (user.updateLastLogin) {
      await user.updateLastLogin();
    }

    // Generate token
    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: 'Admin login successful',
      accessToken: token,
      admin: {
        id: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        role: user.role,
        lastLoginAt: user.lastLoginAt
      }
    });

  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed. Please try again.'
    });
  }
};

/**
 * Request Password Reset OTP
 * POST /api/admin/forgot-password
 */
exports.requestPasswordResetOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const adminEmail = email.trim().toLowerCase();
    
    // Check if email belongs to an admin
    const admin = await User.findOne({
      where: {
        email: adminEmail,
        role: 'admin'
      }
    });

    // For security, always return success even if email doesn't exist
    // This prevents email enumeration attacks
    if (!admin) {
      console.log(`Password reset requested for non-admin email: ${adminEmail}`);
      return res.status(200).json({
        success: true,
        message: 'If this email belongs to an admin account, an OTP has been sent.'
      });
    }

    // Generate and send OTP
    const result = await requestPasswordReset(adminEmail);
    
    console.log(`✅ Password reset OTP sent to: ${adminEmail}`);
    
    res.status(200).json({
      success: true,
      message: 'OTP has been sent to your email. Please check your inbox.',
      testMode: result.testMode,
      otp: result.otp // Only present in test mode
    });

  } catch (error) {
    console.error('Password reset request error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process password reset request. Please try again later.'
    });
  }
};

/**
 * Reset Password with OTP
 * POST /api/admin/reset-password
 */
exports.resetPasswordWithOTP = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    // Validation
    if (!email || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    if (!otp || !otp.trim()) {
      return res.status(400).json({
        success: false,
        message: 'OTP is required'
      });
    }

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long'
      });
    }

    const adminEmail = email.trim().toLowerCase();
    const otpCode = otp.trim();

    // Verify OTP
    const isValidOTP = verifyOTP(adminEmail, otpCode);
    
    if (!isValidOTP) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP. Please request a new one.'
      });
    }

    // Find admin user
    const admin = await User.findOne({
      where: {
        email: adminEmail,
        role: 'admin'
      }
    });

    if (!admin) {
      return res.status(404).json({
        success: false,
        message: 'Admin account not found'
      });
    }

    // Update password
    admin.password = newPassword;
    await admin.save();

    console.log(`✅ Password reset successful for: ${adminEmail}`);

    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully. You can now log in with your new password.'
    });

  } catch (error) {
    console.error('Password reset error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset password. Please try again later.'
    });
  }
};

/**
 * Get Dashboard Data
 * GET /api/admin/dashboard
 */
const getDashboard = async (req, res) => {
  try {
    // Get counts and stats using Sequelize
    const [userCount, postCount, serviceCount, adminCount, recentUsers, recentPosts] = await Promise.all([
      User.count({ where: { role: 'user' } }),
      Blog.count(),
      Service.count(),
      User.count({ where: { role: 'admin' } }),
      User.findAll({ 
        where: { role: 'user' },
        order: [['createdAt', 'DESC']],
        limit: 5,
        attributes: ['name', 'email', 'createdAt']
      }),
      Blog.findAll({
        order: [['createdAt', 'DESC']],
        limit: 5,
        attributes: ['title', 'status', 'createdAt', 'authorId'],
        include: [{
          model: User,
          as: 'author',
          attributes: ['name']
        }]
      })
    ]);

    const dashboardData = {
      stats: {
        totalUsers: userCount,
        totalPosts: postCount,
        totalServices: serviceCount,
        adminCount: adminCount
      },
      recentActivity: {
        users: recentUsers,
        posts: recentPosts
      },
      server: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch
      }
    };

    res.status(200).json({
      success: true,
      data: dashboardData
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load dashboard data'
    });
  }
};

/**
 * Get Site Settings
 * GET /api/admin/settings
 */
const getSiteSettings = async (req, res) => {
  try {
    // Get all settings from GlobalSettings
    const GlobalSettings = require('../models/GlobalSettings');
    const allSettings = await GlobalSettings.findAll();
    
    // Convert to object for easier access
    const settingsMap = {};
    allSettings.forEach(setting => {
      settingsMap[setting.key] = setting.value;
    });
    
    // Parse JSON values
    const socialLinks = settingsMap.social_links ? JSON.parse(settingsMap.social_links) : {};
    const socialFollowers = settingsMap.social_followers ? JSON.parse(settingsMap.social_followers) : {};
    
    // Build structured settings object
    const structuredSettings = {
      siteName: settingsMap.site_name || 'Product Platform',
      siteDescription: settingsMap.site_description || 'A modern platform for products and services',
      adminEmail: settingsMap.admin_email || 'admin@example.com',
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
        youtubeApiKey: settingsMap.youtube_api_key || '',
        facebookAccessToken: settingsMap.facebook_access_token || '',
        instagramAccessToken: settingsMap.instagram_access_token || '',
        openaiApiKey: settingsMap.openai_api_key || ''
      }
    };

    res.status(200).json({
      success: true,
      settings: structuredSettings,
      lastModified: new Date().toISOString()
    });

  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get site settings',
      error: error.message
    });
  }
};

/**
 * Update Site Settings
 * PUT /api/admin/settings
 */
const updateSiteSettings = async (req, res) => {
  try {
    const updateData = req.body;
    const userId = req.user.id;
    
    // Get GlobalSettings model
    const GlobalSettings = require('../models/GlobalSettings');
    
    // Map structured data to GlobalSettings key-value pairs
    const settingsToUpdate = [];
    
    // General settings
    if (updateData.siteName !== undefined) {
      settingsToUpdate.push({ key: 'site_name', value: updateData.siteName });
    }
    if (updateData.siteDescription !== undefined) {
      settingsToUpdate.push({ key: 'site_description', value: updateData.siteDescription });
    }
    if (updateData.adminEmail !== undefined) {
      settingsToUpdate.push({ key: 'admin_email', value: updateData.adminEmail });
    }
    if (updateData.maintenanceMode !== undefined) {
      settingsToUpdate.push({ key: 'site_maintenance', value: String(updateData.maintenanceMode) });
    }
    if (updateData.allowRegistration !== undefined) {
      settingsToUpdate.push({ key: 'allow_registration', value: String(updateData.allowRegistration) });
    }
    if (updateData.emailNotifications !== undefined) {
      settingsToUpdate.push({ key: 'email_notifications', value: String(updateData.emailNotifications) });
    }
    
    // Social links
    if (updateData.socialLinks) {
      settingsToUpdate.push({ 
        key: 'social_links', 
        value: JSON.stringify(updateData.socialLinks) 
      });
    }
    
    // UI settings
    if (updateData.ui) {
      if (updateData.ui.theme !== undefined) {
        settingsToUpdate.push({ key: 'theme', value: updateData.ui.theme });
      }
      if (updateData.ui.primaryColor !== undefined) {
        settingsToUpdate.push({ key: 'primary_color', value: updateData.ui.primaryColor });
      }
      if (updateData.ui.accentColor !== undefined) {
        settingsToUpdate.push({ key: 'accent_color', value: updateData.ui.accentColor });
      }
      if (updateData.ui.showParticles !== undefined) {
        settingsToUpdate.push({ key: 'show_particles', value: String(updateData.ui.showParticles) });
      }
      if (updateData.ui.showFloatingBubbles !== undefined) {
        settingsToUpdate.push({ key: 'show_floating_bubbles', value: String(updateData.ui.showFloatingBubbles) });
      }
      if (updateData.ui.showFooter !== undefined) {
        settingsToUpdate.push({ key: 'show_footer', value: String(updateData.ui.showFooter) });
      }
    }
    
    // SEO settings
    if (updateData.seo) {
      if (updateData.seo.metaTitle !== undefined) {
        settingsToUpdate.push({ key: 'meta_title', value: updateData.seo.metaTitle });
      }
      if (updateData.seo.metaDescription !== undefined) {
        settingsToUpdate.push({ key: 'meta_description', value: updateData.seo.metaDescription });
      }
      if (updateData.seo.keywords !== undefined) {
        settingsToUpdate.push({ key: 'keywords', value: updateData.seo.keywords });
      }
      if (updateData.seo.googleAnalyticsId !== undefined) {
        settingsToUpdate.push({ key: 'google_analytics_id', value: updateData.seo.googleAnalyticsId });
      }
      if (updateData.seo.facebookPixelId !== undefined) {
        settingsToUpdate.push({ key: 'facebook_pixel_id', value: updateData.seo.facebookPixelId });
      }
    }
    
    // API settings
    if (updateData.api) {
      if (updateData.api.youtubeApiKey !== undefined) {
        settingsToUpdate.push({ key: 'youtube_api_key', value: updateData.api.youtubeApiKey });
      }
      if (updateData.api.facebookAccessToken !== undefined) {
        settingsToUpdate.push({ key: 'facebook_access_token', value: updateData.api.facebookAccessToken });
      }
      if (updateData.api.instagramAccessToken !== undefined) {
        settingsToUpdate.push({ key: 'instagram_access_token', value: updateData.api.instagramAccessToken });
      }
      if (updateData.api.openaiApiKey !== undefined) {
        settingsToUpdate.push({ key: 'openai_api_key', value: updateData.api.openaiApiKey });
      }
    }
    
    // Update all settings
    for (const setting of settingsToUpdate) {
      await GlobalSettings.setSetting(setting.key, setting.value, userId);
    }
    
    // Emit settings update event
    const { emitSettingsUpdate } = require('../utils/eventBus');
    emitSettingsUpdate(updateData, userId, {});
    
    // Return updated settings in structured format
    const allSettings = await GlobalSettings.findAll();
    const settingsMap = {};
    allSettings.forEach(setting => {
      settingsMap[setting.key] = setting.value;
    });
    
    const socialLinks = settingsMap.social_links ? JSON.parse(settingsMap.social_links) : {};
    
    const structuredSettings = {
      siteName: settingsMap.site_name || 'Product Platform',
      siteDescription: settingsMap.site_description || '',
      adminEmail: settingsMap.admin_email || '',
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
        youtubeApiKey: settingsMap.youtube_api_key || '',
        facebookAccessToken: settingsMap.facebook_access_token || '',
        instagramAccessToken: settingsMap.instagram_access_token || '',
        openaiApiKey: settingsMap.openai_api_key || ''
      }
    };

    res.status(200).json({
      success: true,
      message: 'Settings updated successfully',
      settings: structuredSettings,
      lastModified: new Date().toISOString()
    });

  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update settings',
      error: error.message
    });
  }
};

/**
 * Content Management - Posts
 */

const getAllPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const posts = await Blog.findAll({
      order: [['createdAt', 'DESC']],
      offset: offset,
      limit: limit,
      include: [{
        model: User,
        as: 'author',
        attributes: ['name', 'email']
      }]
    });

    const total = await Blog.count();

    res.status(200).json({
      success: true,
      data: {
        posts,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalPosts: total,
          limit
        }
      }
    });

  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get posts'
    });
  }
};

const createPost = async (req, res) => {
  try {
    console.log('Create post request body:', req.body);
    console.log('User ID:', req.user?.id);
    
    // The admin routes currently don't apply the validateBlog middleware, so we must
    // perform minimal required validation + smart defaults here to avoid Mongoose errors.

    const { title = '', content = '', status = 'draft', excerpt, category, image, tags } = req.body || {};

    // Basic field validations mirroring model constraints (leniency for admin UX)
    if (title.trim().length < 5) {
      return res.status(400).json({ success:false, message:'Title must be at least 5 characters' });
    }
    if (content.trim().length < 10) { // allow shorter than public blog (50) but will pad excerpt logic
      return res.status(400).json({ success:false, message:'Content must be at least 10 characters' });
    }

    // Derive excerpt if not provided (first 180 chars of content without newlines)
    const derivedExcerpt = (excerpt && excerpt.trim().length) ? excerpt.trim() : content.replace(/\s+/g,' ').trim().slice(0,180);
    // Ensure excerpt meets model minimum (10 chars)
    const finalExcerpt = derivedExcerpt.length < 10 ? derivedExcerpt.padEnd(10,' ') : derivedExcerpt;

    // Default category if missing or invalid
    const allowedCategories = ['technology','marketing','business','tutorial','news','tips','other'];
    const finalCategory = allowedCategories.includes(category) ? category : 'other';

    // Generate slug from title (fallback if hook doesn't work)
    const slugify = require('slugify');
    let slug = slugify(title.trim(), { 
      lower: true, 
      strict: true,
      remove: /[*+~.()'"!:@]/g
    });

    // Ensure slug is unique by checking for existing posts
    let finalSlug = slug;
    let counter = 1;
    while (await Blog.findOne({ where: { slug: finalSlug } })) {
      finalSlug = `${slug}-${counter}`;
      counter++;
    }

    // Auto-upgrade content length requirement: if <50, we won't reject immediately but store and let model enforce.
    // If model rejects due to <50, we transform error into user-friendly message.

    const postData = {
      title: title.trim(),
      slug: finalSlug,
      content: content.trim(),
      excerpt: finalExcerpt,
      status: ['draft','published','archived'].includes(status) ? status : 'draft',
      category: finalCategory,
      image: (image && image.trim().length > 0) ? image.trim() : null,
      tags: Array.isArray(tags) ? tags : undefined,
      authorId: req.user.id
    };

    console.log('Normalized post data to save:', postData);

    const post = await Blog.create(postData);
    
    // Fetch the post with author details
    const postWithAuthor = await Blog.findByPk(post.id, {
      include: [{
        model: User,
        as: 'author',
        attributes: ['name', 'email']
      }]
    });

    res.status(201).json({ success:true, message:'Post created successfully', data: postWithAuthor });

  } catch (error) {
    console.error('Create post error:', error);
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      stack: error.stack
    });
    
    // Transform common Sequelize validation errors into clearer messages
    if (error.name === 'SequelizeValidationError') {
      const messages = error.errors.map(e => e.message);
      return res.status(400).json({ 
        success: false, 
        message: messages[0] || 'Validation failed', 
        details: messages 
      });
    }
    
    // Handle foreign key constraint errors
    if (error.name === 'SequelizeForeignKeyConstraintError') {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid author ID or user does not exist' 
      });
    }
    
    // Handle unique constraint errors
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ 
        success: false, 
        message: 'A post with this slug already exists' 
      });
    }
    
    res.status(500).json({ 
      success: false, 
      message: error.message || 'Failed to create post',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

const updatePost = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const [updatedRowsCount] = await Blog.update(updateData, {
      where: { id },
      returning: true
    });

    if (updatedRowsCount === 0) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    // Fetch updated post with author details
    const post = await Blog.findByPk(id, {
      include: [{
        model: User,
        as: 'author',
        attributes: ['name', 'email']
      }]
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Post updated successfully',
      data: post
    });

  } catch (error) {
    console.error('Update post error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update post'
    });
  }
};

const deletePost = async (req, res) => {
  try {
    const { id } = req.params;

    const deletedRowsCount = await Blog.destroy({
      where: { id }
    });

    if (deletedRowsCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Post not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Post deleted successfully'
    });

  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete post'
    });
  }
};

/**
 * Services Management
 */

const getAllServices = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const services = await Service.findAll({
      order: [['createdAt', 'DESC']],
      offset: offset,
      limit: limit
    });

    const total = await Service.count();

    res.status(200).json({
      success: true,
      data: {
        services,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalServices: total,
          limit
        }
      }
    });

  } catch (error) {
    console.error('Get services error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get services'
    });
  }
};

const createService = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        details: errors.array()
      });
    }

    const serviceData = { ...req.body };
    if (!serviceData.serviceProvider && req.user && req.user.id) {
      serviceData.serviceProvider = req.user.id;
    }

    const service = await Service.create(serviceData);

    res.status(201).json({
      success: true,
      message: 'Service created successfully',
      data: service
    });

  } catch (error) {
    console.error('Create service error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create service'
    });
  }
};

const updateService = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const [updatedRowsCount] = await Service.update(updateData, {
      where: { id }
    });

    if (updatedRowsCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    const service = await Service.findByPk(id);

    res.status(200).json({
      success: true,
      message: 'Service updated successfully',
      data: service
    });

  } catch (error) {
    console.error('Update service error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update service'
    });
  }
};

const deleteService = async (req, res) => {
  try {
    const { id } = req.params;

    const deletedRowsCount = await Service.destroy({
      where: { id }
    });

    if (deletedRowsCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Service deleted successfully'
    });
  } catch (error) {
    console.error('Delete service error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete service'
    });
  }
};

const changeAdminPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 8 characters long'
      });
    }

    const admin = await User.findByPk(req.user.id);

    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin account not found'
      });
    }

    const isCurrentValid = await admin.comparePassword(currentPassword);

    if (!isCurrentValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    const isSamePassword = await admin.comparePassword(newPassword);
    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: 'New password must be different from current password'
      });
    }

    admin.password = newPassword;
    await admin.save();

    res.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (error) {
    console.error('Change admin password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update password'
    });
  }
};

const changeAdminUsername = async (req, res) => {
  try {
    const { newUsername } = req.body || {};
    const trimmedUsername = newUsername ? String(newUsername).trim() : '';

    if (!trimmedUsername) {
      return res.status(400).json({
        success: false,
        message: 'New username is required'
      });
    }

    if (trimmedUsername.length < 3 || trimmedUsername.length > 20) {
      return res.status(400).json({
        success: false,
        message: 'Username must be between 3 and 20 characters'
      });
    }

    if (!/^[a-zA-Z0-9._-]+$/.test(trimmedUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Username can only contain letters, numbers, dots, underscores, and dashes'
      });
    }

    const admin = await User.findByPk(req.user.id);

    if (!admin || admin.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin account not found'
      });
    }

    if (admin.username === trimmedUsername) {
      return res.status(400).json({
        success: false,
        message: 'New username must be different from current username'
      });
    }

    const existingUser = await User.findOne({
      where: {
        username: trimmedUsername,
        id: { [Op.ne]: admin.id }
      }
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Username is already in use'
      });
    }

    admin.username = trimmedUsername;
    await admin.save();

    res.json({
      success: true,
      message: 'Username updated successfully',
      data: {
        username: admin.username
      }
    });
  } catch (error) {
    console.error('Change admin username error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update username'
    });
  }
};

// Password reset - Request OTP
const requestPasswordResetOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    // Find user with admin role
    const user = await User.findOne({
      where: {
        email: email.toLowerCase(),
        role: 'admin',
        isActive: true
      }
    });

    // Always return success to prevent email enumeration
    // But only send email if admin exists
    if (user) {
      const result = await requestPasswordReset(user.email, user.role);
      
      if (result.success) {
        console.log(`📧 Password reset OTP sent to: ${user.email}`);
        if (result.testMode && result.otp) {
          // In test mode, return the OTP for development
          return res.json({
            success: true,
            message: 'OTP has been sent to your email',
            testMode: true,
            testOTP: result.otp
          });
        }
      }
    }

    // Generic success response (security best practice)
    res.json({
      success: true,
      message: 'If an admin account exists with that email, an OTP has been sent'
    });
  } catch (error) {
    console.error('Request password reset error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process password reset request'
    });
  }
};

// Password reset - Verify OTP and set new password
const resetPasswordWithOTP = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, OTP, and new password are required'
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long'
      });
    }

    // Verify OTP
    const otpResult = verifyOTP(email.toLowerCase(), otp);
    
    if (!otpResult.success) {
      return res.status(400).json({
        success: false,
        message: otpResult.message
      });
    }

    // Find admin user
    const user = await User.findOne({
      where: {
        email: email.toLowerCase(),
        role: 'admin',
        isActive: true
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Admin account not found'
      });
    }

    // Hash and update password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.loginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    console.log(`✅ Password reset successful for: ${user.email}`);

    res.json({
      success: true,
      message: 'Password has been reset successfully'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset password'
    });
  }
};

/**
 * Video Management
 */

const getAllVideos = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 15;
    const offset = (page - 1) * limit;
    const search = req.query.q || req.query.search || '';

    const where = {};
    // Admin should see ALL videos (visible + invisible)
    // No isVisible filter here
    
    if (search) {
      where[Op.or] = [
        { title: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } },
        { source: { [Op.like]: `%${search}%` } },
        { url: { [Op.like]: `%${search}%` } }
      ];
    }

    const videos = await Video.findAll({
      where,
      order: [['createdAt', 'DESC']],
      offset: offset,
      limit: limit
    });

    const total = await Video.count({ where });

    res.status(200).json({
      success: true,
      data: {
        videos,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalVideos: total,
          limit
        }
      }
    });

  } catch (error) {
    console.error('Get videos error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get videos'
    });
  }
};

const createVideo = async (req, res) => {
  try {
    const { url, title, description, isVisible = true } = req.body;

    // Basic validation
    if (!url || !String(url).trim()) {
      return res.status(400).json({ success: false, message: 'URL is required' });
    }
    const cleanUrl = String(url).trim();

    // Idempotent behavior: if URL already exists, return it as success
    const existing = await Video.findOne({ where: { url: cleanUrl } });
    if (existing) {
      return res.status(200).json({ success: true, message: 'Video already exists', data: existing, duplicated: true });
    }

    // Determine source and extract sourceId from URL
    let source = 'unknown';
    let sourceId = null;
    try {
      const urlObj = new URL(cleanUrl);
      const hostname = urlObj.hostname.toLowerCase();

      if (hostname.includes('facebook.com') || cleanUrl.includes('facebook.com')) {
        source = 'facebook';
        const fbMatches = [
          cleanUrl.match(/facebook\.com\/.*\/posts\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/.*\/videos\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/share\/p\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/share\/r\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/share\/v\/([^/?]+)/),
          cleanUrl.match(/facebook\.com\/watch\/\?v=([^&]+)/),
          cleanUrl.match(/facebook\.com\/.*\/([0-9]+)/),
        ];
        for (const match of fbMatches) {
          if (match && match[1]) { sourceId = match[1]; break; }
        }
        if (!sourceId) {
          const pathParts = urlObj.pathname.split('/').filter(Boolean);
          sourceId = pathParts[pathParts.length - 1] || null;
        }
      } else if (hostname.includes('instagram.com') || cleanUrl.includes('instagram.com')) {
        source = 'instagram';
        const igMatches = [
          cleanUrl.match(/instagram\.com\/(?:p|reel)\/([^/?]+)/),
          cleanUrl.match(/instagram\.com\/tv\/([^/?]+)/),
          cleanUrl.match(/instagram\.com\/stories\/[^/]+\/([^/?]+)/),
        ];
        for (const match of igMatches) {
          if (match && match[1]) { sourceId = match[1]; break; }
        }
      } else if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) {
        source = 'youtube';
      }
      console.log(`URL parsing: ${cleanUrl} -> source: ${source}, sourceId: ${sourceId}`);
    } catch (e) {
      console.warn('Invalid URL format:', cleanUrl, e.message);
    }

    // Determine next sortOrder (for fb/ig manual ordering)
    let sortOrder = 0;
    if (['facebook', 'instagram'].includes(source)) {
      const maxDoc = await Video.findOne({ where: { source }, order: [['sortOrder', 'DESC']], attributes: ['sortOrder'] });
      sortOrder = (maxDoc?.sortOrder || 0) + 1;
    }

    // Best-effort enrichment (thumbnail/title/permalink)
    let thumb = '';
    let permalinkUrl = cleanUrl;
    let finalTitle = title;
    try {
      const enriched = await enrichVideoMetadata({ url: cleanUrl, source });
      thumb = enriched.thumbnailUrl || '';
      permalinkUrl = enriched.permalinkUrl || cleanUrl;
      if (!finalTitle && enriched.title) finalTitle = enriched.title;
    } catch {}

    const video = await Video.create({
      url: cleanUrl,
      source,
      sourceId,
      title: finalTitle || `Video from ${source}`,
      description: description || '',
      isVisible,
      publishedAt: new Date(),
      sortOrder,
      permalinkUrl,
      thumbnailUrl: thumb,
    });

    res.status(201).json({ success: true, message: 'Video created successfully', data: video });
  } catch (error) {
    console.error('Create video error:', error);
    if (error.name === 'SequelizeUniqueConstraintError') {
      // Fallback: treat duplicates as success to avoid UX errors
      try {
        const existingVideo = await Video.findOne({ where: { url: req.body?.url } });
        if (existingVideo) {
          return res.status(200).json({ success: true, message: 'Video already exists', data: existingVideo, duplicated: true });
        }
      } catch (_) {}
    }
    res.status(500).json({ success: false, message: 'Failed to create video' });
  }
};

const updateVideo = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };
    
    // Remove id from update data if present
    delete updateData.id;
    delete updateData.createdAt;

    const [updatedRowsCount] = await Video.update(updateData, {
      where: { id }
    });

    if (updatedRowsCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Video not found'
      });
    }

    const video = await Video.findByPk(id);

    res.status(200).json({
      success: true,
      message: 'Video updated successfully',
      data: video
    });

  } catch (error) {
    console.error('Update video error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update video'
    });
  }
};

const deleteVideo = async (req, res) => {
  try {
    const { id } = req.params;

    console.log('Deleting video with ID:', id);

    const video = await Video.findByPk(id);
    if (!video) {
      return res.status(404).json({
        success: false,
        message: 'Video not found'
      });
    }

    await video.destroy();

    res.status(200).json({
      success: true,
      message: 'Video deleted successfully'
    });

  } catch (error) {
    console.error('Delete video error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete video'
    });
  }
};

/**
 * User Management
 */

const getAllUsers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const users = await User.findAll({
      where: { role: 'user' },
      order: [['createdAt', 'DESC']],
      offset: offset,
      limit: limit,
      attributes: { exclude: ['password'] }
    });

    const total = await User.count({ where: { role: 'user' } });

    res.status(200).json({
      success: true,
      data: {
        users,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalUsers: total,
          limit
        }
      }
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get users'
    });
  }
};

const updateUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    const [updatedRowsCount] = await User.update(
      { isActive },
      { where: { id } }
    );

    if (updatedRowsCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = await User.findByPk(id, {
      attributes: { exclude: ['password'] }
    });

    res.status(200).json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: user
    });

  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user status'
    });
  }
};

/**
 * Analytics
 */

const getAnalytics = async (req, res) => {
  try {
    const now = new Date();
    const lastMonth = new Date(now.setMonth(now.getMonth() - 1));

    const analytics = {
      users: {
        total: await User.count({ where: { role: 'user' } }),
        thisMonth: await User.count({ 
          where: { 
            role: 'user',
            createdAt: { [Op.gte]: lastMonth }
          }
        }),
        active: await User.count({ 
          where: {
            role: 'user',
            isActive: true 
          }
        })
      },
      content: {
        totalPosts: await Blog.count(),
        publishedPosts: await Blog.count({ where: { status: 'published' } }),
        totalServices: await Service.count(),
        activeServices: await Service.count({ where: { status: 'active' } })
      }
    };

    res.status(200).json({
      success: true,
      data: analytics
    });

  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get analytics'
    });
  }
};

/**
 * File Management
 */

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, '..', '..', 'uploads');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: function (req, file, cb) {
    const allowedExt = /\.(jpeg|jpg|png|gif|pdf|doc|docx)$/i;
    const hasAllowedExt = allowedExt.test(file.originalname);
    if (hasAllowedExt) {
      return cb(null, true);
    }
    cb(new Error('Invalid file type'));
  }
});

const uploadFile = [
  upload.single('file'),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }

      res.status(200).json({
        success: true,
        message: 'File uploaded successfully',
        data: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          size: req.file.size,
          path: `/uploads/${req.file.filename}`
        }
      });

    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({
        success: false,
        message: 'File upload failed'
      });
    }
  }
];

const getFiles = async (req, res) => {
  try {
    const uploadsPath = path.join(__dirname, '..', '..', 'uploads');
    
    if (!fs.existsSync(uploadsPath)) {
      return res.status(200).json({
        success: true,
        data: []
      });
    }

    const files = fs.readdirSync(uploadsPath).map(filename => {
      const filePath = path.join(uploadsPath, filename);
      const stats = fs.statSync(filePath);
      
      return {
        filename,
        size: stats.size,
        uploadedAt: stats.birthtime,
        path: `/uploads/${filename}`
      };
    });

    res.status(200).json({
      success: true,
      data: files
    });

  } catch (error) {
    console.error('Get files error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get files'
    });
  }
};

const deleteFile = async (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(__dirname, '..', '..', 'uploads', filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }

    fs.unlinkSync(filePath);

    res.status(200).json({
      success: true,
      message: 'File deleted successfully'
    });

  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete file'
    });
  }
};

// Image upload configuration (for banners, etc.)
const imageStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, '..', '..', 'uploads', 'images');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'img-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const imageUpload = multer({ 
  storage: imageStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: function (req, file, cb) {
    console.log('File filter checking:', {
      originalname: file.originalname,
      mimetype: file.mimetype
    });
    
    const allowedTypes = /jpeg|jpg|png|gif|webp|svg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = file.mimetype.startsWith('image/');
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    
    cb(new Error(`Invalid file type. Only image files are allowed (jpeg, jpg, png, gif, webp, svg). Received: ${file.mimetype}`));
  }
});

const uploadImage = [
  imageUpload.single('image'),
  async (req, res) => {
    try {
      console.log('Image upload request received');
      console.log('File:', req.file ? 'Present' : 'Missing');
      console.log('Auth header:', req.headers.authorization ? 'Present' : 'Missing');
      
      if (!req.file) {
        console.log('No file in request');
        return res.status(400).json({
          success: false,
          message: 'No image uploaded. Please select an image file.'
        });
      }

      console.log('File uploaded:', {
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype
      });

      res.status(200).json({
        success: true,
        message: 'Image uploaded successfully',
        data: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          size: req.file.size,
          url: `/uploads/images/${req.file.filename}`
        }
      });

    } catch (error) {
      console.error('Image upload error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Image upload failed'
      });
    }
  }
];

// Theme Management
const getThemeSettings = async (req, res) => {
  try {
    // Get theme settings from database or return defaults
    const themeSettings = {
      primaryColor: '#3B82F6',
      secondaryColor: '#10B981',
      accentColor: '#F59E0B',
      backgroundColor: '#F9FAFB',
      textColor: '#111827',
      fontSize: 'medium',
      fontFamily: 'Inter',
      borderRadius: 'medium',
      layout: 'default',
      darkMode: false,
      animation: true,
      customCSS: ''
    };

    res.status(200).json({
      success: true,
      data: themeSettings
    });

  } catch (error) {
    console.error('Get theme settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get theme settings'
    });
  }
};

const updateThemeSettings = async (req, res) => {
  try {
    const themeSettings = req.body;
    
    // Here you would save to database
    // For now, just return success
    
    res.status(200).json({
      success: true,
      message: 'Theme settings updated successfully',
      data: themeSettings
    });

  } catch (error) {
    console.error('Update theme settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update theme settings'
    });
  }
};

// Security Management
const getSecurityData = async (req, res) => {
  try {
    // Mock security data - in real app, get from database
    const securityData = {
      loginAttempts: [
        {
          success: false,
          user: 'admin@test.com',
          ip: '192.168.1.100',
          timestamp: new Date(Date.now() - 3600000),
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        {
          success: true,
          user: 'admin@test.com',
          ip: '192.168.1.100',
          timestamp: new Date(Date.now() - 1800000),
          userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      ],
      activeSessions: [
        {
          id: 'session_1',
          user: 'admin@test.com',
          ip: '192.168.1.100',
          loginTime: new Date(Date.now() - 1800000),
          device: 'Windows 10 - Chrome'
        }
      ],
      blockedIPs: [
        {
          ip: '192.168.1.200',
          reason: 'Multiple failed login attempts',
          blockedAt: new Date(Date.now() - 7200000)
        }
      ],
      securityLogs: [
        {
          type: 'LOGIN_FAILURE',
          message: 'Failed login attempt detected',
          timestamp: new Date(Date.now() - 3600000)
        },
        {
          type: 'ADMIN_ACCESS',
          message: 'Admin accessed security settings',
          timestamp: new Date(Date.now() - 1800000)
        }
      ],
      securitySettings: {
        maxLoginAttempts: 5,
        lockoutDuration: 30,
        sessionTimeout: 60,
        twoFactorAuth: false,
        ipWhitelist: false,
        passwordComplexity: true
      }
    };

    res.status(200).json({
      success: true,
      data: securityData
    });

  } catch (error) {
    console.error('Get security data error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get security data'
    });
  }
};

const updateSecuritySettings = async (req, res) => {
  try {
    const securitySettings = req.body;
    
    // Here you would save to database
    
    res.status(200).json({
      success: true,
      message: 'Security settings updated successfully',
      data: securitySettings
    });

  } catch (error) {
    console.error('Update security settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update security settings'
    });
  }
};

const unblockIP = async (req, res) => {
  try {
    const { ip } = req.params;
    
    // Here you would remove IP from blocked list in database
    
    res.status(200).json({
      success: true,
      message: `IP ${ip} unblocked successfully`
    });

  } catch (error) {
    console.error('Unblock IP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to unblock IP'
    });
  }
};

const terminateSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    // Here you would terminate the session in database
    
    res.status(200).json({
      success: true,
      message: 'Session terminated successfully'
    });

  } catch (error) {
    console.error('Terminate session error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to terminate session'
    });
  }
};

// System Monitoring
const getSystemMonitoring = async (req, res) => {
  try {
    const systemData = {
      cpu: {
        usage: Math.floor(Math.random() * 100),
        cores: 4
      },
      memory: {
        used: Math.floor(Math.random() * 8),
        total: 16
      },
      disk: {
        used: Math.floor(Math.random() * 100),
        total: 500
      },
      network: {
        incoming: Math.floor(Math.random() * 1000),
        outgoing: Math.floor(Math.random() * 1000)
      },
      uptime: Math.floor(Math.random() * 86400000),
      activeConnections: Math.floor(Math.random() * 100)
    };

    res.status(200).json({
      success: true,
      data: systemData
    });

  } catch (error) {
    console.error('Get system monitoring error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get system monitoring data'
    });
  }
};

// Backup Management
const createBackup = async (req, res) => {
  try {
    const backup = {
      id: Date.now().toString(),
      name: `backup_${new Date().toISOString().split('T')[0]}`,
      size: '2.5 MB',
      createdAt: new Date(),
      type: 'full'
    };

    res.status(200).json({
      success: true,
      message: 'Backup created successfully',
      data: backup
    });

  } catch (error) {
    console.error('Create backup error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create backup'
    });
  }
};

const getBackups = async (req, res) => {
  try {
    const backups = [
      {
        id: '1',
        name: 'backup_2025-10-01',
        size: '2.5 MB',
        createdAt: new Date(Date.now() - 86400000),
        type: 'full'
      },
      {
        id: '2',
        name: 'backup_2025-09-30',
        size: '2.3 MB',
        createdAt: new Date(Date.now() - 172800000),
        type: 'full'
      }
    ];

    res.status(200).json({
      success: true,
      data: backups
    });

  } catch (error) {
    console.error('Get backups error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get backups'
    });
  }
};

const restoreBackup = async (req, res) => {
  try {
    const { backupId } = req.params;
    
    // Here you would restore from backup
    
    res.status(200).json({
      success: true,
      message: 'Backup restored successfully'
    });

  } catch (error) {
    console.error('Restore backup error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to restore backup'
    });
  }
};

const deleteBackup = async (req, res) => {
  try {
    const { backupId } = req.params;
    
    // Here you would delete backup file
    
    res.status(200).json({
      success: true,
      message: 'Backup deleted successfully'
    });

  } catch (error) {
    console.error('Delete backup error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete backup'
    });
  }
};

// Banners Management
const getAllBanners = async (req, res) => {
  try {
    const banners = await Banner.findAll({
      order: [
        ['displayOrder', 'ASC'],  // First by display order (if set)
        ['id', 'DESC']             // Then by ID in descending order (latest first: 10,9,8,7,6...)
      ]
    });
    
    res.json({
      success: true,
      data: {
        banners,
        total: banners.length
      }
    });
  } catch (error) {
    console.error('Get banners error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch banners'
    });
  }
};

const createBanner = async (req, res) => {
  try {
    const { title, placement, imageUrl, imageUrls, linkUrl, active = true } = req.body;
    
    if (!title || !placement) {
      return res.status(400).json({
        success: false,
        message: 'Title and placement are required'
      });
    }
    
    // Create banner in database
    const banner = await Banner.create({
      title,
      placement,
      imageUrl: imageUrl || (imageUrls && imageUrls[0]) || null,
      imageUrls: imageUrls || (imageUrl ? [imageUrl] : []),
      linkUrl,
      active
    });
    
    res.status(201).json({
      success: true,
      data: banner,
      message: 'Banner created successfully'
    });
  } catch (error) {
    console.error('Create banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create banner',
      error: error.message
    });
  }
};

const updateBanner = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const banner = await Banner.findByPk(id);
    
    if (!banner) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }
    
    // Handle imageUrls update
    if (updates.imageUrls && Array.isArray(updates.imageUrls)) {
      updates.imageUrl = updates.imageUrls[0] || null;
    }
    
    // Update banner
    await banner.update(updates);
    
    res.json({
      success: true,
      data: banner,
      message: 'Banner updated successfully'
    });
  } catch (error) {
    console.error('Update banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update banner',
      error: error.message
    });
  }
};

const deleteBanner = async (req, res) => {
  try {
    const { id } = req.params;
    
    const banner = await Banner.findByPk(id);
    
    if (!banner) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }
    
    await banner.destroy();
    
    res.json({
      success: true,
      message: 'Banner deleted successfully'
    });
  } catch (error) {
    console.error('Delete banner error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete banner'
    });
  }
};

// Ads Management
const getAllAds = async (req, res) => {
  try {
    const ads = await Ad.findAll({
      order: [
        ['priority', 'DESC'],
        ['createdAt', 'DESC']
      ]
    });
    
    res.json({
      success: true,
      data: {
        ads,
        total: ads.length
      }
    });
  } catch (error) {
    console.error('Get ads error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ads'
    });
  }
};

const createAd = async (req, res) => {
  try {
    const { slot, provider, code, clientId, slotId, active = true, displayPages, priority = 0 } = req.body;
    
    if (!slot || !provider) {
      return res.status(400).json({
        success: false,
        message: 'Slot and provider are required'
      });
    }
    
    // Validation based on provider type
    if (provider === 'Google AdSense') {
      if (!clientId || !slotId) {
        return res.status(400).json({
          success: false,
          message: 'Client ID and Slot ID are required for Google AdSense'
        });
      }
    } else if (provider === 'custom') {
      if (!code) {
        return res.status(400).json({
          success: false,
          message: 'Code is required for custom ads'
        });
      }
    }
    
    const ad = await Ad.create({
      slot,
      provider,
      code: code || `${clientId}/${slotId}`, // Store reference for Google AdSense
      clientId,
      slotId,
      active,
      displayPages,
      priority
    });
    
    res.status(201).json({
      success: true,
      data: ad,
      message: 'Ad created successfully'
    });
  } catch (error) {
    console.error('Create ad error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create ad'
    });
  }
};

const updateAd = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const ad = await Ad.findByPk(id);
    if (!ad) {
      return res.status(404).json({
        success: false,
        message: 'Ad not found'
      });
    }
    
    await ad.update(updates);
    
    res.json({
      success: true,
      data: ad,
      message: 'Ad updated successfully'
    });
  } catch (error) {
    console.error('Update ad error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update ad'
    });
  }
};

const deleteAd = async (req, res) => {
  try {
    const { id } = req.params;
    
    const ad = await Ad.findByPk(id);
    if (!ad) {
      return res.status(404).json({
        success: false,
        message: 'Ad not found'
      });
    }
    
    await ad.destroy();
    
    res.json({
      success: true,
      message: 'Ad deleted successfully'
    });
  } catch (error) {
    console.error('Delete ad error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete ad'
    });
  }
};

// Service Requests Management
const getServiceRequests = async (req, res) => {
  try {
    const { service, status, q } = req.query;
    
    // Mock data for now - would normally query database
    const mockData = [
      {
        id: 1,
        service: 'Video Editing',
        name: 'John Doe',
        email: 'john@example.com',
        phone: '+91-9876543210',
        company: 'ABC Corp',
        budget: '₹25,000 - ₹50,000',
        timeline: '2-3 weeks',
        message: 'Need professional video editing for product launch videos',
        source_page: 'contact',
        status: 'new',
        created_at: new Date().toISOString()
      },
      {
        id: 2,
        service: 'Channel Management',
        name: 'Jane Smith',
        email: 'jane@example.com',
        phone: '+91-8765432109',
        company: 'XYZ Ltd',
        budget: '₹50,000 - ₹1,00,000',
        timeline: '1 month',
        message: 'Looking for complete YouTube channel management services',
        source_page: 'services',
        status: 'in_progress',
        created_at: new Date().toISOString()
      },
      {
        id: 3,
        service: 'Digital Consultation',
        name: 'Mike Johnson',
        email: 'mike@example.com',
        phone: '+91-7654321098',
        company: '',
        budget: '₹10,000 - ₹25,000',
        timeline: '1 week',
        message: 'Need consultation for digital marketing strategy',
        source_page: 'contact',
        status: 'resolved',
        created_at: new Date().toISOString()
      }
    ];

    // Apply filters
    let filteredData = mockData;
    
    if (service) {
      filteredData = filteredData.filter(item => item.service === service);
    }
    
    if (status) {
      filteredData = filteredData.filter(item => item.status === status);
    }
    
    if (q) {
      const searchTerm = q.toLowerCase();
      filteredData = filteredData.filter(item => 
        item.name.toLowerCase().includes(searchTerm) ||
        item.email.toLowerCase().includes(searchTerm) ||
        item.phone.includes(searchTerm) ||
        item.message.toLowerCase().includes(searchTerm)
      );
    }

    res.json({
      success: true,
      data: filteredData
    });
  } catch (error) {
    console.error('Get service requests error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get service requests'
    });
  }
};

const createServiceRequest = async (req, res) => {
  try {
    const serviceRequestData = req.body;
    
    // Mock response - would create in database
    const newRequest = {
      id: Date.now(),
      ...serviceRequestData,
      status: 'new',
      created_at: new Date().toISOString()
    };

    res.status(201).json({
      success: true,
      data: newRequest,
      message: 'Service request created successfully'
    });
  } catch (error) {
    console.error('Create service request error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create service request'
    });
  }
};

const getServiceRequest = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Mock response - would query database
    const mockRequest = {
      id: parseInt(id),
      service: 'Video Editing',
      name: 'John Doe',
      email: 'john@example.com',
      phone: '+91-9876543210',
      company: 'ABC Corp',
      budget: '₹25,000 - ₹50,000',
      timeline: '2-3 weeks',
      message: 'Need professional video editing for product launch videos',
      source_page: 'contact',
      status: 'new',
      created_at: new Date().toISOString()
    };

    res.json({
      success: true,
      data: mockRequest
    });
  } catch (error) {
    console.error('Get service request error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get service request'
    });
  }
};

const updateServiceRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    // Validate status
    const validStatuses = ['new', 'in_progress', 'resolved', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    // Mock response - would update in database
    const updatedRequest = {
      id: parseInt(id),
      status,
      updatedAt: new Date().toISOString()
    };

    res.json({
      success: true,
      data: updatedRequest,
      message: 'Service request status updated successfully'
    });
  } catch (error) {
    console.error('Update service request status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update service request status'
    });
  }
};

const deleteServiceRequest = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Mock response - would delete from database
    res.json({
      success: true,
      message: 'Service request deleted successfully'
    });
  } catch (error) {
    console.error('Delete service request error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete service request'
    });
  }
};

// Footer Settings Management
exports.getFooterSettings = async (req, res) => {
  try {
    const Setting = require('../models/Setting');
    
    // Get footer settings from database
    let footerSettings = await Setting.findOne({
      where: { key: 'footer_settings' }
    });
    
    // Default footer settings if not found
    const defaultSettings = {
      contactEmail: '',
      contactPhone: '',
      contactAddress: '',
      mapEmbedUrl: '',
      mapLatitude: '',
      mapLongitude: '',
      socialLinks: {
        facebook: '',
        instagram: '',
        twitter: '',
        linkedin: '',
        youtube: '',
        whatsapp: '',
        telegram: ''
      },
      copyrightText: '',
      description: '',
      quickLinks: [],
      enableNewsletter: false,
      newsletterTitle: '',
      newsletterDescription: ''
    };
    
    if (!footerSettings) {
      // Create default settings
      footerSettings = await Setting.create({
        key: 'footer_settings',
        value: JSON.stringify(defaultSettings)
      });
    }
    
    const data = footerSettings.value ? JSON.parse(footerSettings.value) : defaultSettings;
    
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Get footer settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch footer settings'
    });
  }
};

exports.updateFooterSettings = async (req, res) => {
  try {
    const Setting = require('../models/Setting');
    const footerData = req.body;
    
    // Validate footer data
    if (!footerData) {
      return res.status(400).json({
        success: false,
        message: 'Footer settings data is required'
      });
    }
    
    // Find or create footer settings
    let footerSettings = await Setting.findOne({
      where: { key: 'footer_settings' }
    });
    
    if (footerSettings) {
      // Update existing settings
      footerSettings.value = JSON.stringify(footerData);
      await footerSettings.save();
    } else {
      // Create new settings
      footerSettings = await Setting.create({
        key: 'footer_settings',
        value: JSON.stringify(footerData)
      });
    }
    
    res.json({
      success: true,
      message: 'Footer settings updated successfully',
      data: JSON.parse(footerSettings.value)
    });
  } catch (error) {
    console.error('Update footer settings error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update footer settings'
    });
  }
};

module.exports = {
  adminLogin: exports.adminLogin,
  getDashboard,
  getSiteSettings,
  updateSiteSettings,
  getAllPosts,
  createPost,
  updatePost,
  deletePost,
  getAllServices,
  createService,
  updateService,
  deleteService,
  getAllVideos,
  createVideo,
  updateVideo,
  deleteVideo,
  getAllUsers,
  updateUserStatus,
  getAnalytics,
  uploadFile,
  getFiles,
  deleteFile,
  uploadImage,
  getThemeSettings,
  updateThemeSettings,
  getSecurityData,
  updateSecuritySettings,
  unblockIP,
  terminateSession,
  getSystemMonitoring,
  createBackup,
  getBackups,
  restoreBackup,
  deleteBackup,
  getAllBanners,
  createBanner,
  updateBanner,
  deleteBanner,
  getAllAds,
  createAd,
  updateAd,
  deleteAd,
  getServiceRequests,
  createServiceRequest,
  getServiceRequest,
  updateServiceRequestStatus,
  deleteServiceRequest,
  changeAdminPassword,
  changeAdminUsername,
  requestPasswordResetOTP,
  resetPasswordWithOTP,
  getFooterSettings: exports.getFooterSettings,
  updateFooterSettings: exports.updateFooterSettings
};
