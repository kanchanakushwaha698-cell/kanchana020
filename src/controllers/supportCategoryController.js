// supportCategoryController.js - API controller for support categories management
const { SupportCategory } = require('../models');

// Get all active support categories
exports.getCategories = async (req, res) => {
  try {
    const categories = await SupportCategory.findAll({
      where: { isActive: true },
      order: [['displayOrder', 'ASC'], ['name', 'ASC']]
    });

    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Error fetching support categories:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch support categories',
      error: error.message
    });
  }
};

// Get all categories (including inactive) - Admin only
exports.getAllCategories = async (req, res) => {
  try {
    const categories = await SupportCategory.findAll({
      order: [['displayOrder', 'ASC'], ['name', 'ASC']]
    });

    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('Error fetching all support categories:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch support categories',
      error: error.message
    });
  }
};

// Get single category by ID
exports.getCategoryById = async (req, res) => {
  try {
    const { id } = req.params;

    const category = await SupportCategory.findByPk(id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Support category not found'
      });
    }

    res.json({
      success: true,
      data: category
    });
  } catch (error) {
    console.error('Error fetching support category:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch support category',
      error: error.message
    });
  }
};

// Create new category - Admin only
exports.createCategory = async (req, res) => {
  try {
    const {
      name,
      description,
      icon,
      color,
      isActive,
      displayOrder,
      autoAssignRules,
      slaHours,
      metadata
    } = req.body;

    // Validation
    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Category name is required'
      });
    }

    // Check for duplicate name
    const existingCategory = await SupportCategory.findOne({ where: { name } });
    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: 'A category with this name already exists'
      });
    }

    // Create category
    const category = await SupportCategory.create({
      name,
      description,
      icon: icon || 'tool',
      color: color || '#6B7280',
      isActive: isActive !== undefined ? isActive : true,
      displayOrder: displayOrder || 0,
      autoAssignRules,
      slaHours: slaHours || 48,
      metadata: metadata || {}
    });

    res.status(201).json({
      success: true,
      message: 'Support category created successfully',
      data: category
    });
  } catch (error) {
    console.error('Error creating support category:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create support category',
      error: error.message
    });
  }
};

// Update category - Admin only
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      description,
      icon,
      color,
      isActive,
      displayOrder,
      autoAssignRules,
      slaHours,
      metadata
    } = req.body;

    const category = await SupportCategory.findByPk(id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Support category not found'
      });
    }

    // Check for duplicate name (excluding current category)
    if (name && name !== category.name) {
      const existingCategory = await SupportCategory.findOne({ where: { name } });
      if (existingCategory) {
        return res.status(409).json({
          success: false,
          message: 'A category with this name already exists'
        });
      }
    }

    // Update category
    await category.update({
      name: name || category.name,
      description: description !== undefined ? description : category.description,
      icon: icon || category.icon,
      color: color || category.color,
      isActive: isActive !== undefined ? isActive : category.isActive,
      displayOrder: displayOrder !== undefined ? displayOrder : category.displayOrder,
      autoAssignRules: autoAssignRules !== undefined ? autoAssignRules : category.autoAssignRules,
      slaHours: slaHours !== undefined ? slaHours : category.slaHours,
      metadata: metadata !== undefined ? metadata : category.metadata
    });

    res.json({
      success: true,
      message: 'Support category updated successfully',
      data: category
    });
  } catch (error) {
    console.error('Error updating support category:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update support category',
      error: error.message
    });
  }
};

// Delete category - Admin only
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    const category = await SupportCategory.findByPk(id);

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Support category not found'
      });
    }

    // Check if category is being used by any tickets
    const { SupportTicket } = require('../models');
    const ticketCount = await SupportTicket.count({ where: { serviceId: id } });

    if (ticketCount > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete category. It is currently assigned to ${ticketCount} ticket(s).`,
        ticketCount
      });
    }

    await category.destroy();

    res.json({
      success: true,
      message: 'Support category deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting support category:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete support category',
      error: error.message
    });
  }
};

// Reorder categories - Admin only
exports.reorderCategories = async (req, res) => {
  try {
    const { categoryOrders } = req.body;

    if (!Array.isArray(categoryOrders)) {
      return res.status(400).json({
        success: false,
        message: 'categoryOrders must be an array of {id, displayOrder} objects'
      });
    }

    // Update display order for each category
    const updatePromises = categoryOrders.map(({ id, displayOrder }) =>
      SupportCategory.update({ displayOrder }, { where: { id } })
    );

    await Promise.all(updatePromises);

    res.json({
      success: true,
      message: 'Category order updated successfully'
    });
  } catch (error) {
    console.error('Error reordering categories:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reorder categories',
      error: error.message
    });
  }
};
