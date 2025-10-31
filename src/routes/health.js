const express = require('express');
const { sequelize } = require('../models');
const router = express.Router();

// Basic health check
router.get('/', (req, res) => {
  const healthData = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.version,
    environment: process.env.NODE_ENV || 'development'
  };
  
  res.status(200).json(healthData);
});

// Database health check
router.get('/db', async (req, res) => {
  try {
    // Check MySQL connection
    await sequelize.authenticate();
    
    res.status(200).json({
      status: 'ok',
      database: 'MySQL',
      connection: 'connected',
      dialect: sequelize.getDialect(),
      databaseName: sequelize.getDatabaseName(),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      database: 'MySQL',
      connection: 'error',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Detailed system health
router.get('/detailed', async (req, res) => {
  let databaseStatus;
  try {
    await sequelize.authenticate();
    databaseStatus = {
      connected: true,
      dialect: sequelize.getDialect(),
      databaseName: sequelize.getDatabaseName(),
      status: 'MySQL connected'
    };
  } catch (error) {
    databaseStatus = {
      connected: false,
      error: error.message,
      status: 'MySQL connection failed'
    };
  }

  const healthData = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    system: {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.version,
      platform: process.platform,
      arch: process.arch,
      pid: process.pid
    },
    database: databaseStatus,
    environment: {
      nodeEnv: process.env.NODE_ENV || 'development',
      port: process.env.PORT || 4000
    }
  };
  
  res.status(200).json(healthData);
});

module.exports = router;