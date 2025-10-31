const express = require('express');
const router = express.Router();
const { Ad } = require('../models');
const { Op } = require('sequelize');

// Public route - Get active ads
router.get('/', async (req, res) => {
  try {
    const { slot, page } = req.query;
    
    const where = { active: true };
    
    // Filter by slot if provided
    if (slot) {
      where.slot = slot;
    }
    
    // Filter by page if provided
    if (page) {
      where.displayPages = {
        [Op.contains]: [page]
      };
    }
    
    const ads = await Ad.findAll({
      where,
      order: [
        ['priority', 'DESC'],
        ['createdAt', 'DESC']
      ],
      attributes: ['id', 'slot', 'provider', 'code', 'clientId', 'slotId', 'displayPages', 'priority']
    });
    
    res.json({
      success: true,
      data: ads
    });
  } catch (error) {
    console.error('Get public ads error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ads'
    });
  }
});

// Get ad by slot
router.get('/slot/:slot', async (req, res) => {
  try {
    const { slot } = req.params;
    
    const ad = await Ad.findOne({
      where: { 
        slot,
        active: true
      },
      order: [['priority', 'DESC']],
      attributes: ['id', 'slot', 'provider', 'code', 'clientId', 'slotId', 'displayPages', 'priority']
    });
    
    if (!ad) {
      return res.status(404).json({
        success: false,
        message: 'No active ad found for this slot'
      });
    }
    
    res.json({
      success: true,
      data: ad
    });
  } catch (error) {
    console.error('Get ad by slot error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ad'
    });
  }
});

module.exports = router;
