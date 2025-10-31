const { body, param, query } = require('express-validator');
const validator = require('validator');

// User validation rules
const validateSignup = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
  
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  
  body('name')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters')
];

const validateLogin = [
  body('identifier')
    .notEmpty()
    .withMessage('Email or username is required')
    .trim(),
  
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

const validateProfileUpdate = [
  body('name')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Name cannot exceed 50 characters'),
  
  body('username')
    .optional()
    .trim()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores')
];

// Service validation rules
const validateService = [
  body('title')
    .trim()
    .isLength({ min: 3, max: 100 })
    .withMessage('Service title must be between 3 and 100 characters'),
  
  body('description')
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage('Service description must be between 10 and 500 characters'),
  
  body('category')
    .isIn(['digital-marketing', 'web-development', 'branding', 'consulting', 'design', 'other'])
    .withMessage('Invalid service category'),
  
  body('startingPrice')
    .isNumeric()
    .withMessage('Starting price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Starting price cannot be negative'),
  
  body('features')
    .isArray({ min: 1 })
    .withMessage('At least one feature is required'),
  
  body('features.*')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Each feature must be between 2 and 100 characters'),
  
  body('icon')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Icon class cannot exceed 50 characters'),
  
  body('duration')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Duration cannot exceed 50 characters'),
  
  body('deliverables')
    .optional()
    .isArray()
    .withMessage('Deliverables must be an array'),
  
  body('deliverables.*')
    .optional()
    .trim()
    .isLength({ min: 2, max: 200 })
    .withMessage('Each deliverable must be between 2 and 200 characters'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  
  body('tags.*')
    .optional()
    .trim()
    .isLength({ min: 2, max: 30 })
    .withMessage('Each tag must be between 2 and 30 characters')
];

const validateServiceUpdate = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 100 })
    .withMessage('Service title must be between 3 and 100 characters'),
  
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage('Service description must be between 10 and 500 characters'),
  
  body('category')
    .optional()
    .isIn(['digital-marketing', 'web-development', 'branding', 'consulting', 'design', 'other'])
    .withMessage('Invalid service category'),
  
  body('startingPrice')
    .optional()
    .isNumeric()
    .withMessage('Starting price must be a number')
    .isFloat({ min: 0 })
    .withMessage('Starting price cannot be negative'),
  
  body('features')
    .optional()
    .isArray({ min: 1 })
    .withMessage('At least one feature is required'),
  
  body('features.*')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Each feature must be between 2 and 100 characters')
];

const validateServiceQuery = [
  query('category')
    .optional()
    .isIn(['all', 'digital-marketing', 'web-development', 'branding', 'consulting', 'design', 'other'])
    .withMessage('Invalid category filter'),
  
  query('minPrice')
    .optional()
    .isNumeric()
    .withMessage('Minimum price must be a number'),
  
  query('maxPrice')
    .optional()
    .isNumeric()
    .withMessage('Maximum price must be a number'),
  
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50')
];

// Blog validation rules
const validateBlog = [
  body('title')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Blog title must be between 5 and 200 characters'),
  
  body('excerpt')
    .trim()
    .isLength({ min: 10, max: 300 })
    .withMessage('Blog excerpt must be between 10 and 300 characters'),
  
  body('content')
    .trim()
    .isLength({ min: 50 })
    .withMessage('Blog content must be at least 50 characters'),
  
  body('image')
    .optional()
    .isURL()
    .withMessage('Please provide a valid image URL'),
  
  body('category')
    .isIn(['technology', 'marketing', 'business', 'tutorial', 'news', 'tips', 'other'])
    .withMessage('Invalid blog category'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  
  body('tags.*')
    .optional()
    .trim()
    .isLength({ min: 2, max: 30 })
    .withMessage('Each tag must be between 2 and 30 characters'),
  
  body('status')
    .optional()
    .isIn(['draft', 'published', 'archived'])
    .withMessage('Invalid blog status')
];

const validateBlogUpdate = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Blog title must be between 5 and 200 characters'),
  
  body('excerpt')
    .optional()
    .trim()
    .isLength({ min: 10, max: 300 })
    .withMessage('Blog excerpt must be between 10 and 300 characters'),
  
  body('content')
    .optional()
    .trim()
    .isLength({ min: 50 })
    .withMessage('Blog content must be at least 50 characters'),
  
  body('image')
    .optional()
    .isURL()
    .withMessage('Please provide a valid image URL'),
  
  body('category')
    .optional()
    .isIn(['technology', 'marketing', 'business', 'tutorial', 'news', 'tips', 'other'])
    .withMessage('Invalid blog category')
];

const validateBlogQuery = [
  query('category')
    .optional()
    .isIn(['all', 'technology', 'marketing', 'business', 'tutorial', 'news', 'tips', 'other'])
    .withMessage('Invalid category filter'),
  
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50')
];

// Product validation rules
const validateProduct = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Product title is required')
    .isLength({ max: 100 })
    .withMessage('Title cannot exceed 100 characters'),
  
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Product description is required')
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  
  body('stock')
    .isInt({ min: 0 })
    .withMessage('Stock must be a non-negative integer'),
  
  body('category')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Category cannot exceed 50 characters'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  
  body('tags.*')
    .optional()
    .trim()
    .isLength({ max: 30 })
    .withMessage('Each tag cannot exceed 30 characters'),
  
  body('images')
    .optional()
    .isArray()
    .withMessage('Images must be an array'),
  
  body('images.*')
    .optional()
    .isURL()
    .withMessage('Each image must be a valid URL')
];

const validateProductUpdate = [
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Product title cannot be empty')
    .isLength({ max: 100 })
    .withMessage('Title cannot exceed 100 characters'),
  
  body('description')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Product description cannot be empty')
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  
  body('stock')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock must be a non-negative integer'),
  
  body('category')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Category cannot exceed 50 characters'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  
  body('tags.*')
    .optional()
    .trim()
    .isLength({ max: 30 })
    .withMessage('Each tag cannot exceed 30 characters'),
  
  body('images')
    .optional()
    .isArray()
    .withMessage('Images must be an array'),
  
  body('images.*')
    .optional()
    .isURL()
    .withMessage('Each image must be a valid URL'),
  
  body('status')
    .optional()
    .isIn(['active', 'inactive', 'draft'])
    .withMessage('Status must be active, inactive, or draft')
];

// Parameter validation
const validateObjectId = (paramName) => [
  param(paramName)
    .isMongoId()
    .withMessage(`${paramName} must be a valid MongoDB ObjectId`)
];

// Query validation for product search
const validateProductQuery = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  query('minPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Minimum price must be a positive number'),
  
  query('maxPrice')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Maximum price must be a positive number'),
  
  query('sort')
    .optional()
    .isIn(['price', '-price', 'createdAt', '-createdAt', 'title', '-title', 'views', '-views'])
    .withMessage('Invalid sort option')
];

// Admin validation rules
const validateSiteSettings = [
  body('siteName')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Site name must be between 1 and 100 characters'),
  
  body('siteDescription')
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Site description must be between 1 and 500 characters'),
  
  body('contactEmail')
    .isEmail()
    .withMessage('Please provide a valid contact email')
    .normalizeEmail(),
  
  body('socialLinks.facebook')
    .optional()
    .isURL()
    .withMessage('Please provide a valid Facebook URL'),
  
  body('socialLinks.instagram')
    .optional()
    .isURL()
    .withMessage('Please provide a valid Instagram URL'),
  
  
  body('socialLinks.telegram')
    .optional()
    .isURL()
    .withMessage('Please provide a valid Telegram URL'),
  
  body('seo.title')
    .trim()
    .isLength({ min: 1, max: 60 })
    .withMessage('SEO title must be between 1 and 60 characters'),
  
  body('seo.description')
    .trim()
    .isLength({ min: 1, max: 160 })
    .withMessage('SEO description must be between 1 and 160 characters')
];

const validatePost = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Post title must be between 1 and 200 characters'),
  
  body('content')
    .trim()
    .isLength({ min: 1 })
    .withMessage('Post content is required'),
  
  body('excerpt')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Excerpt cannot exceed 300 characters'),
  
  body('category')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Category cannot exceed 50 characters'),
  
  body('status')
    .optional()
    .isIn(['draft', 'published', 'archived'])
    .withMessage('Invalid status')
];

// For partial updates of posts
const validatePostUpdate = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Post title must be between 1 and 200 characters'),
  
  body('content')
    .optional()
    .trim()
    .isLength({ min: 1 })
    .withMessage('Post content is required'),
  
  body('excerpt')
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage('Excerpt cannot exceed 300 characters'),
  
  body('category')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Category cannot exceed 50 characters'),
  
  body('status')
    .optional()
    .isIn(['draft', 'published', 'archived'])
    .withMessage('Invalid status')
];

// Global Settings validation
const validateGlobalSettings = [
  // Site Identity
  body('siteName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Site name must be between 1 and 100 characters'),
  
  body('siteDescription')
    .optional()
    .trim()
    .isLength({ min: 1, max: 300 })
    .withMessage('Site description must be between 1 and 300 characters'),
  
  body('siteLogo')
    .optional()
    .isURL()
    .withMessage('Site logo must be a valid URL'),
  
  body('favicon')
    .optional()
    .isURL()
    .withMessage('Favicon must be a valid URL'),

  // Brand Colors
  body('brandColors.primary')
    .optional()
    .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .withMessage('Primary color must be a valid hex color'),
  
  body('brandColors.secondary')
    .optional()
    .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .withMessage('Secondary color must be a valid hex color'),
  
  body('brandColors.accent')
    .optional()
    .matches(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/)
    .withMessage('Accent color must be a valid hex color'),

  // Contact Information
  body('contact.email')
    .optional()
    .isEmail()
    .withMessage('Contact email must be valid'),
  
  body('contact.phone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Phone number cannot exceed 20 characters'),

  // Social Links
  body('socialLinks.facebook')
    .optional()
    .isURL()
    .withMessage('Facebook URL must be valid'),
  
  body('socialLinks.twitter')
    .optional()
    .isURL()
    .withMessage('Twitter URL must be valid'),
  
  body('socialLinks.instagram')
    .optional()
    .isURL()
    .withMessage('Instagram URL must be valid'),

  // SEO Settings
  body('seo.metaTitle')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Meta title cannot exceed 60 characters'),
  
  body('seo.metaDescription')
    .optional()
    .trim()
    .isLength({ max: 160 })
    .withMessage('Meta description cannot exceed 160 characters'),
  
  body('seo.canonicalUrl')
    .optional()
    .isURL()
    .withMessage('Canonical URL must be valid'),

  // Analytics
  body('analytics.googleAnalyticsId')
    .optional()
    .matches(/^(UA-\d+-\d+|G-[A-Z0-9]+)$/)
    .withMessage('Google Analytics ID format is invalid'),
  
  body('analytics.googleTagManagerId')
    .optional()
    .matches(/^GTM-[A-Z0-9]+$/)
    .withMessage('Google Tag Manager ID format is invalid'),

  // Email Settings
  body('email.fromEmail')
    .optional()
    .isEmail()
    .withMessage('From email must be valid'),
  
  body('email.replyToEmail')
    .optional()
    .isEmail()
    .withMessage('Reply-to email must be valid'),

  // Content Settings
  body('content.postsPerPage')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Posts per page must be between 1 and 100'),
  
  body('content.excerptLength')
    .optional()
    .isInt({ min: 50, max: 500 })
    .withMessage('Excerpt length must be between 50 and 500 characters'),

  // Security Settings
  body('security.maxFileSize')
    .optional()
    .isInt({ min: 1024 })
    .withMessage('Max file size must be at least 1KB'),
  
  body('security.rateLimitRequests')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Rate limit requests must be at least 1')
];

const validateSupportTicket = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Name must be between 2 and 120 characters'),

  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),

  body('subject')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Subject must be between 5 and 200 characters'),

  body('description')
    .trim()
    .isLength({ min: 20, max: 5000 })
    .withMessage('Description must be between 20 and 5000 characters'),

  body('platform')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Platform must be between 2 and 50 characters'),

  body('category')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Category must be between 2 and 50 characters'),

  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Priority must be low, medium, high, or urgent'),

  body('attachments')
    .optional()
    .isArray()
    .withMessage('Attachments must be an array'),

  body('attachments.*')
    .optional()
    .isURL()
    .withMessage('Each attachment must be a valid URL')
];

const validateSupportTicketUpdate = [
  body('status')
    .optional()
    .isIn(['new', 'in_progress', 'resolved', 'closed'])
    .withMessage('Status must be new, in_progress, resolved, or closed'),

  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Priority must be low, medium, high, or urgent'),

  body('assignedTo')
    .optional({ nullable: true })
    .custom(value => value === null || value === '' || Number.isInteger(value) || /^[0-9]+$/.test(String(value)))
    .withMessage('Assigned user must be a numeric id or null'),

  body('adminNotes')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 5000 })
    .withMessage('Admin notes cannot exceed 5000 characters'),

  body('resolutionSummary')
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 5000 })
    .withMessage('Resolution summary cannot exceed 5000 characters')
];

const validateSupportQuery = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),

  query('status')
    .optional()
    .isIn(['new', 'in_progress', 'resolved', 'closed'])
    .withMessage('Invalid status filter'),

  query('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'urgent'])
    .withMessage('Invalid priority filter'),

  query('platform')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Platform filter must be between 2 and 50 characters'),

  query('search')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Search term cannot exceed 200 characters'),

  query('sort')
    .optional()
    .isIn(['recent', 'oldest', 'priority', 'status'])
    .withMessage('Invalid sort option')
];

module.exports = {
  validateSignup,
  validateLogin,
  validateProfileUpdate,
  validateService,
  validateServiceUpdate,
  validateServiceQuery,
  validateBlog,
  validateBlogUpdate,
  validateBlogQuery,
  validateProduct,
  validateProductUpdate,
  validateObjectId,
  validateProductQuery,
  validateSiteSettings,
  validateGlobalSettings,
  validatePost,
  validatePostUpdate,
  validateSupportTicket,
  validateSupportTicketUpdate,
  validateSupportQuery
};