const express = require('express');
const router = express.Router();

const blogController = require('../controllers/blogController');
const { authenticateToken, optionalAuth, requireAdmin } = require('../middlewares/auth');
const { 
  validateBlog, 
  validateBlogUpdate, 
  validateObjectId,
  validateBlogQuery 
} = require('../middlewares/validation');

/**
 * @route   GET /api/blogs
 * @desc    Get all published blog posts with search and filtering
 * @access  Public
 */
router.get('/', validateBlogQuery, blogController.getBlogs);

/**
 * @route   GET /api/blogs/categories
 * @desc    Get all blog categories
 * @access  Public
 */
router.get('/categories', blogController.getCategories);

/**
 * @route   GET /api/blogs/featured
 * @desc    Get featured blog posts
 * @access  Public
 */
router.get('/featured', blogController.getFeaturedBlogs);

/**
 * @route   GET /api/blogs/stats
 * @desc    Get blog statistics
 * @access  Private (Admin only)
 */
router.get('/stats', authenticateToken, requireAdmin, blogController.getBlogStats);

/**
 * @route   GET /api/blogs/my
 * @desc    Get current user's blog posts
 * @access  Private
 */
router.get('/my', authenticateToken, blogController.getMyBlogs);

/**
 * @route   POST /api/blogs
 * @desc    Create new blog post
 * @access  Private (Author/Admin)
 */
router.post('/', authenticateToken, validateBlog, blogController.createBlog);

/**
 * @route   GET /api/blogs/:id
 * @desc    Get single blog post by ID or slug
 * @access  Public
 */
router.get('/:id', blogController.getBlog);

/**
 * @route   PUT /api/blogs/:id
 * @desc    Update blog post
 * @access  Private (Author/Admin)
 */
router.put('/:id', authenticateToken, validateObjectId, validateBlogUpdate, blogController.updateBlog);

/**
 * @route   DELETE /api/blogs/:id
 * @desc    Delete blog post
 * @access  Private (Author/Admin)
 */
router.delete('/:id', authenticateToken, validateObjectId, blogController.deleteBlog);

/**
 * @route   POST /api/blogs/:id/like
 * @desc    Like a blog post
 * @access  Public
 */
router.post('/:id/like', validateObjectId, blogController.likeBlog);

module.exports = router;