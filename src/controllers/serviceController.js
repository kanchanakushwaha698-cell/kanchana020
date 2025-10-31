const { validationResult } = require('express-validator');
const Service = require('../models/Service');

/**
 * Get all services with filtering and search
 * GET /api/services
 */
const getServices = async (req, res) => {
  try {
    const {
      category = 'all',
      search,
      minPrice,
      maxPrice,
      popular,
      page = 1,
      limit = 12,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOrderValue = sortOrder === 'desc' ? -1 : 1;

    let services;
    let total;

    if (search) {
      // Use search method for text search
      services = await Service.search(search, {
        category: category !== 'all' ? category : undefined,
        minPrice: minPrice ? parseFloat(minPrice) : undefined,
        maxPrice: maxPrice ? parseFloat(maxPrice) : undefined,
        popular: popular === 'true' ? true : undefined,
        sortBy,
        sortOrder: sortOrderValue,
        limit: parseInt(limit),
        skip
      });

      // Get total count for search
      const searchQuery = { 
        active: true,
        $text: { $search: search }
      };
      if (category !== 'all') searchQuery.category = category;
      total = await Service.countDocuments(searchQuery);
    } else {
      // Regular filtering
      const query = { active: true };
      
      if (category !== 'all') query.category = category;
      if (minPrice || maxPrice) {
        query.startingPrice = {};
        if (minPrice) query.startingPrice.$gte = parseFloat(minPrice);
        if (maxPrice) query.startingPrice.$lte = parseFloat(maxPrice);
      }
      if (popular === 'true') query.popular = true;

      services = await Service.find(query)
        .populate('serviceProvider', 'name email')
        .sort({ [sortBy]: sortOrderValue })
        .skip(skip)
        .limit(parseInt(limit));

      total = await Service.countDocuments(query);
    }

    res.status(200).json({
      success: true,
      data: services,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        totalItems: total,
        hasNext: parseInt(page) * parseInt(limit) < total,
        hasPrev: parseInt(page) > 1
      },
      filters: {
        category,
        search,
        minPrice,
        maxPrice,
        popular
      }
    });

  } catch (error) {
    console.error('Get services error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch services'
    });
  }
};

/**
 * Get single service by ID or slug
 * GET /api/services/:id
 */
const getService = async (req, res) => {
  try {
    const { id } = req.params;
    let service;

    // Check if id is a valid ObjectId or treat as slug
    if (id.match(/^[0-9a-fA-F]{24}$/)) {
      service = await Service.findById(id).populate('serviceProvider', 'name email');
    } else {
      service = await Service.findOne({ slug: id }).populate('serviceProvider', 'name email');
    }

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    // Increment views if user is different from service provider
    if (!req.user || req.user.id !== service.serviceProvider._id.toString()) {
      await service.incrementViews();
    }

    res.status(200).json({
      success: true,
      data: service
    });

  } catch (error) {
    console.error('Get service error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch service'
    });
  }
};

/**
 * Get service categories
 * GET /api/services/categories
 */
const getCategories = async (req, res) => {
  try {
    const categories = await Service.distinct('category', { active: true });
    
    // Get service count for each category
    const categoriesWithCount = await Promise.all(
      categories.map(async (category) => {
        const count = await Service.countDocuments({ category, active: true });
        return { name: category, count };
      })
    );

    res.status(200).json({
      success: true,
      data: categoriesWithCount
    });

  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch categories'
    });
  }
};

/**
 * Create new service (Admin/Service Provider only)
 * POST /api/services
 */
const createService = async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        details: errors.array()
      });
    }

    const serviceData = {
      ...req.body,
      serviceProvider: req.user.id
    };

    const service = new Service(serviceData);
    await service.save();

    const populatedService = await Service.findById(service._id)
      .populate('serviceProvider', 'name email');

    res.status(201).json({
      success: true,
      message: 'Service created successfully',
      data: populatedService
    });

  } catch (error) {
    console.error('Create service error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Service with this title already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create service'
    });
  }
};

/**
 * Update service (Admin/Owner only)
 * PUT /api/services/:id
 */
const updateService = async (req, res) => {
  try {
    const { id } = req.params;

    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        details: errors.array()
      });
    }

    const service = await Service.findById(id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    // Check ownership or admin role
    if (req.user.role !== 'admin' && service.serviceProvider.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this service'
      });
    }

    const updatedService = await Service.findByIdAndUpdate(
      id,
      { ...req.body },
      { 
        new: true, 
        runValidators: true 
      }
    ).populate('serviceProvider', 'name email');

    res.status(200).json({
      success: true,
      message: 'Service updated successfully',
      data: updatedService
    });

  } catch (error) {
    console.error('Update service error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Service title must be unique'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update service'
    });
  }
};

/**
 * Delete service (Admin/Owner only)
 * DELETE /api/services/:id
 */
const deleteService = async (req, res) => {
  try {
    const { id } = req.params;

    const service = await Service.findById(id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    // Check ownership or admin role
    if (req.user.role !== 'admin' && service.serviceProvider.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this service'
      });
    }

    await Service.findByIdAndDelete(id);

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

/**
 * Get my services (Service Provider)
 * GET /api/services/my
 */
const getMyServices = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOrderValue = sortOrder === 'desc' ? -1 : 1;

    const services = await Service.find({ serviceProvider: req.user.id })
      .sort({ [sortBy]: sortOrderValue })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Service.countDocuments({ serviceProvider: req.user.id });

    res.status(200).json({
      success: true,
      data: services,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        totalItems: total,
        hasNext: parseInt(page) * parseInt(limit) < total,
        hasPrev: parseInt(page) > 1
      }
    });

  } catch (error) {
    console.error('Get my services error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch your services'
    });
  }
};

/**
 * Toggle service status (Admin/Owner only)
 * PATCH /api/services/:id/toggle
 */
const toggleServiceStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const service = await Service.findById(id);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: 'Service not found'
      });
    }

    // Check ownership or admin role
    if (req.user.role !== 'admin' && service.serviceProvider.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this service'
      });
    }

    service.active = !service.active;
    await service.save();

    res.status(200).json({
      success: true,
      message: `Service ${service.active ? 'activated' : 'deactivated'} successfully`,
      data: { active: service.active }
    });

  } catch (error) {
    console.error('Toggle service status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update service status'
    });
  }
};

module.exports = {
  getServices,
  getService,
  getCategories,
  createService,
  updateService,
  deleteService,
  getMyServices,
  toggleServiceStatus
};