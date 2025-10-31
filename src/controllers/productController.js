const { validationResult } = require('express-validator');
const { Op } = require('sequelize');
const Product = require('../models/Product');

/**
 * Get all products with pagination and search
 * GET /api/products
 */
const getProducts = async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const {
      q = '',
      category = '',
      minPrice = 0,
      maxPrice = Number.MAX_SAFE_INTEGER,
      page = 1,
      limit = 10,
      sort = '-createdAt',
      status = 'active'
    } = req.query;

    // Build search options
    const searchOptions = {
      q,
      category,
      minPrice: parseFloat(minPrice),
      maxPrice: parseFloat(maxPrice),
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100), // Cap at 100
      sort,
      status
    };

    // Get products
    const products = await Product.searchProducts(searchOptions);

    // Get total count for pagination
    let countQuery = Product.find({ status });
    
    if (q) {
      countQuery = countQuery.find({
        $or: [
          { title: { $regex: q, $options: 'i' } },
          { description: { $regex: q, $options: 'i' } },
          { category: { $regex: q, $options: 'i' } },
          { tags: { $in: [new RegExp(q, 'i')] } }
        ]
      });
    }

    if (category) {
      countQuery = countQuery.where('category').regex(new RegExp(category, 'i'));
    }

    countQuery = countQuery.where('price').gte(searchOptions.minPrice).lte(searchOptions.maxPrice);

    const totalProducts = await Product.count({
      where: {
        ...(q && {
          [Op.or]: [
            { name: { [Op.like]: `%${q}%` } },
            { description: { [Op.like]: `%${q}%` } }
          ]
        }),
        ...(category && { category: { [Op.like]: `%${category}%` } }),
        price: {
          [Op.gte]: searchOptions.minPrice,
          [Op.lte]: searchOptions.maxPrice
        }
      }
    });
    const totalPages = Math.ceil(totalProducts / searchOptions.limit);

    res.status(200).json({
      success: true,
      data: products,
      pagination: {
        currentPage: searchOptions.page,
        totalPages,
        totalProducts,
        hasNextPage: searchOptions.page < totalPages,
        hasPrevPage: searchOptions.page > 1
      },
      filters: {
        query: q,
        category,
        priceRange: { min: searchOptions.minPrice, max: searchOptions.maxPrice },
        status,
        sort
      }
    });

  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      error: 'Failed to fetch products'
    });
  }
};

/**
 * Get single product by ID
 * GET /api/products/:id
 */
const getProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findByPk(id, {
      include: [{
        model: require('../models/User'),
        as: 'createdBy',
        attributes: ['name', 'username', 'email']
      }]
    });

    if (!product) {
      return res.status(404).json({
        error: 'Product not found'
      });
    }

    // Increment views if user is not the owner
    if (!req.user || req.user.id !== product.createdBy.id.toString()) {
      await product.increment('views');
    }

    res.status(200).json({
      success: true,
      data: product
    });

  } catch (error) {
    console.error('Get product error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid product ID'
      });
    }

    res.status(500).json({
      error: 'Failed to fetch product'
    });
  }
};

/**
 * Create new product
 * POST /api/products
 */
const createProduct = async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const {
      title,
      description,
      price,
      stock,
      category,
      tags,
      images,
      status = 'active'
    } = req.body;

    // Create product
    const product = new Product({
      title,
      description,
      price,
      stock,
      category,
      tags,
      images,
      status,
      createdBy: req.user.id
    });

    await product.save();

    // Populate creator info
    await product.populate('createdBy', 'name username email');

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product
    });

  } catch (error) {
    console.error('Create product error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        error: 'Product with this title already exists'
      });
    }

    res.status(500).json({
      error: 'Failed to create product'
    });
  }
};

/**
 * Update product
 * PUT /api/products/:id
 */
const updateProduct = async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { id } = req.params;
    const updates = req.body;

    // Find product
    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        error: 'Product not found'
      });
    }

    // Check ownership or admin
    if (req.user.role !== 'admin' && product.createdBy.toString() !== req.user.id) {
      return res.status(403).json({
        error: 'Access denied. You can only update your own products.'
      });
    }

    // Update product
    await Product.update(updates, { where: { id } });

    const updatedProduct = await Product.findByPk(id, {
      include: [{
        model: require('../models/User'),
        as: 'createdBy',
        attributes: ['name', 'username', 'email']
      }]
    });

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: updatedProduct
    });

  } catch (error) {
    console.error('Update product error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid product ID'
      });
    }

    if (error.code === 11000) {
      return res.status(400).json({
        error: 'Product with this title already exists'
      });
    }

    res.status(500).json({
      error: 'Failed to update product'
    });
  }
};

/**
 * Delete product
 * DELETE /api/products/:id
 */
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    // Find product
    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        error: 'Product not found'
      });
    }

    // Check ownership or admin
    if (req.user.role !== 'admin' && product.createdBy.toString() !== req.user.id) {
      return res.status(403).json({
        error: 'Access denied. You can only delete your own products.'
      });
    }

    // Delete product
    await Product.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully'
    });

  } catch (error) {
    console.error('Delete product error:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({
        error: 'Invalid product ID'
      });
    }

    res.status(500).json({
      error: 'Failed to delete product'
    });
  }
};

/**
 * Get products by current user
 * GET /api/products/my
 */
const getMyProducts = async (req, res) => {
  try {
    const {
      status = '',
      page = 1,
      limit = 10,
      sort = '-createdAt'
    } = req.query;

    const options = {};
    if (status) {
      options.status = status;
    }

    let query = Product.findByCreator(req.user.id, options);

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    query = query.skip(skip).limit(parseInt(limit));

    // Sorting
    query = query.sort(sort);

    const products = await query;

    // Get total count
    const totalProducts = await Product.countDocuments({
      createdBy: req.user.id,
      ...(status && { status })
    });

    const totalPages = Math.ceil(totalProducts / parseInt(limit));

    res.status(200).json({
      success: true,
      data: products,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalProducts,
        hasNextPage: parseInt(page) < totalPages,
        hasPrevPage: parseInt(page) > 1
      }
    });

  } catch (error) {
    console.error('Get my products error:', error);
    res.status(500).json({
      error: 'Failed to fetch your products'
    });
  }
};

/**
 * Get product categories
 * GET /api/products/categories
 */
const getCategories = async (req, res) => {
  try {
    const categories = await Product.distinct('category', { 
      status: 'active',
      category: { $ne: null, $ne: '' }
    });

    res.status(200).json({
      success: true,
      data: categories.sort()
    });

  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      error: 'Failed to fetch categories'
    });
  }
};

module.exports = {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getMyProducts,
  getCategories
};