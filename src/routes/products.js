const express = require('express');
const router = express.Router();

const productController = require('../controllers/productController');
const { authenticateToken, optionalAuth } = require('../middlewares/auth');
const { 
  validateProduct, 
  validateProductUpdate, 
  validateObjectId,
  validateProductQuery 
} = require('../middlewares/validation');

/**
 * @route   GET /api/products
 * @desc    Get all products with search and pagination
 * @access  Public
 */
router.get('/', validateProductQuery, optionalAuth, productController.getProducts);

/**
 * @route   GET /api/products/categories
 * @desc    Get all product categories
 * @access  Public
 */
router.get('/categories', productController.getCategories);

/**
 * @route   GET /api/products/my
 * @desc    Get current user's products
 * @access  Private
 */
router.get('/my', authenticateToken, productController.getMyProducts);

/**
 * @route   GET /api/products/:id
 * @desc    Get single product by ID
 * @access  Public
 */
router.get('/:id', validateObjectId('id'), optionalAuth, productController.getProduct);

/**
 * @route   POST /api/products
 * @desc    Create new product
 * @access  Private
 */
router.post('/', authenticateToken, validateProduct, productController.createProduct);

/**
 * @route   PUT /api/products/:id
 * @desc    Update product
 * @access  Private (Owner or Admin)
 */
router.put('/:id', authenticateToken, validateObjectId('id'), validateProductUpdate, productController.updateProduct);

/**
 * @route   DELETE /api/products/:id
 * @desc    Delete product
 * @access  Private (Owner or Admin)
 */
router.delete('/:id', authenticateToken, validateObjectId('id'), productController.deleteProduct);

module.exports = router;