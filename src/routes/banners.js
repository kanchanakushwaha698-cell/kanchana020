const express = require('express');
const router = express.Router();
const { Banner } = require('../models');
const { Op } = require('sequelize');

/**
 * GET /api/banners
 * Public endpoint to fetch active banners
 * Query params: placement (optional), active (optional)
 */
router.get('/', async (req, res) => {
  try {
    const { placement, active } = req.query;
    
    const where = {};
    
    // Filter by placement if specified
    if (placement) {
      where.placement = placement;
    }
    
    // Filter by active status (default: only active banners)
    if (active === 'false') {
      where.active = false;
    } else if (active === 'true' || !active) {
      where.active = true;
    }
    
    // Only show banners within their date range (if dates are set)
    const now = new Date();
    where[Op.or] = [
      { startDate: null },
      { startDate: { [Op.lte]: now } }
    ];
    where[Op.and] = [
      {
        [Op.or]: [
          { endDate: null },
          { endDate: { [Op.gte]: now } }
        ]
      }
    ];
    
    const banners = await Banner.findAll({
      where,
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
      message: 'Failed to fetch banners',
      error: error.message
    });
  }
});

/**
 * POST /api/banners/:id/impression
 * Track banner impression (view)
 */
router.post('/:id/impression', async (req, res) => {
  try {
    const { id } = req.params;
    
    const banner = await Banner.findByPk(id);
    
    if (!banner) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }
    
    await banner.increment('impressionCount');
    
    res.json({
      success: true,
      message: 'Impression tracked'
    });
  } catch (error) {
    console.error('Track impression error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to track impression'
    });
  }
});

/**
 * POST /api/banners/:id/click
 * Track banner click
 */
router.post('/:id/click', async (req, res) => {
  try {
    const { id } = req.params;
    
    const banner = await Banner.findByPk(id);
    
    if (!banner) {
      return res.status(404).json({
        success: false,
        message: 'Banner not found'
      });
    }
    
    await banner.increment('clickCount');
    
    res.json({
      success: true,
      message: 'Click tracked'
    });
  } catch (error) {
    console.error('Track click error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to track click'
    });
  }
});

module.exports = router;
