const express = require('express');
const router = express.Router();

const serviceController = require('../controllers/serviceController');
const { authenticateToken, optionalAuth, requireAdmin } = require('../middlewares/auth');
const { 
  validateService, 
  validateServiceUpdate, 
  validateObjectId,
  validateServiceQuery 
} = require('../middlewares/validation');

/**
 * @route   GET /api/services
 * @desc    Get all services with search and filtering
 * @access  Public
 */
router.get('/', validateServiceQuery, optionalAuth, serviceController.getServices);

/**
 * @route   GET /api/services/categories
 * @desc    Get all service categories
 * @access  Public
 */
router.get('/categories', serviceController.getCategories);

/**
 * @route   GET /api/services/my
 * @desc    Get current user's services
 * @access  Private
 */
router.get('/my', authenticateToken, serviceController.getMyServices);

/**
 * @route   POST /api/services
 * @desc    Create new service
 * @access  Private (Service Provider/Admin)
 */
router.post('/', authenticateToken, validateService, serviceController.createService);

/**
 * @route   GET /api/services/:id
 * @desc    Get single service by ID or slug
 * @access  Public
 */
router.get('/:id', optionalAuth, serviceController.getService);

/**
 * @route   PUT /api/services/:id
 * @desc    Update service
 * @access  Private (Owner/Admin)
 */
router.put('/:id', authenticateToken, validateObjectId, validateServiceUpdate, serviceController.updateService);

/**
 * @route   DELETE /api/services/:id
 * @desc    Delete service
 * @access  Private (Owner/Admin)
 */
router.delete('/:id', authenticateToken, validateObjectId, serviceController.deleteService);

/**
 * @route   PATCH /api/services/:id/toggle
 * @desc    Toggle service active status
 * @access  Private (Owner/Admin)
 */
router.patch('/:id/toggle', authenticateToken, validateObjectId, serviceController.toggleServiceStatus);

module.exports = router;