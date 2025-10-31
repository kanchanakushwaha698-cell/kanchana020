const jwt = require('jsonwebtoken');
const { User } = require('../models');

// Middleware to verify JWT token
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') 
      ? authHeader.substring(7) 
      : null;

    if (!token) {
      return res.status(401).json({ 
        error: 'Access denied. No token provided.' 
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user from database using Sequelize
    const user = await User.findByPk(decoded.id);
    
    if (!user) {
      return res.status(401).json({ 
        error: 'Invalid token. User not found.' 
      });
    }

    if (!user.isActive) {
      return res.status(401).json({ 
        error: 'Account is deactivated.' 
      });
    }

    // Attach user to request
    req.user = {
      id: user.id,
      email: user.email,
      username: user.username,
      name: user.name,
      role: user.role
    };

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ 
        error: 'Invalid token.' 
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        error: 'Token expired. Please login again.' 
      });
    }

    console.error('Auth middleware error:', error);
    return res.status(500).json({ 
      error: 'Authentication failed.' 
    });
  }
};

// Middleware to check if user is admin
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required.'
    });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({
      error: 'Admin access required.'
    });
  }

  next();
};

// Generic role authorization middleware with hierarchy support
const authorizeRole = (role) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required.'
    });
  }

  // Simple role check for now - in Sequelize we'll handle role hierarchy differently
  if (req.user.role !== 'admin' && req.user.role !== role) {
    return res.status(403).json({
      error: `${role} role or higher required.`
    });
  }

  next();
};

// Permission-based authorization middleware
const requirePermission = (permission) => async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(401).json({ error: 'User not found.' });
    // Admin override for any permission
    if (user.role === 'admin') return next();
    if (!user.hasPermission || !user.hasPermission(permission)) {
      return res.status(403).json({ error: `Permission '${permission}' required.` });
    }
    next();
  } catch (error) {
    console.error('Permission check error:', error);
    return res.status(500).json({ error: 'Permission check failed.' });
  }
};

// Multiple permissions (all required)
const requirePermissions = (permissions) => async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required.'
    });
  }

  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(401).json({
        error: 'User not found.'
      });
    }

    const hasAllPermissions = permissions.every(permission => 
      user.hasPermission ? user.hasPermission(permission) : false
    );
    if (!hasAllPermissions) {
      return res.status(403).json({
        error: `Permissions required: ${permissions.join(', ')}`
      });
    }
    next();
  } catch (error) {
    console.error('Permissions check error:', error);
    return res.status(500).json({
      error: 'Permissions check failed.'
    });
  }
};

// Any of the permissions (at least one required)
const requireAnyPermission = (permissions) => async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      error: 'Authentication required.'
    });
  }

  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(401).json({
        error: 'User not found.'
      });
    }

    const hasAnyPermission = permissions.some(permission => 
      user.hasPermission ? user.hasPermission(permission) : false
    );
    if (!hasAnyPermission) {
      return res.status(403).json({
        error: `At least one of these permissions required: ${permissions.join(', ')}`
      });
    }
    next();
  } catch (error) {
    console.error('Permission check error:', error);
    return res.status(500).json({
      error: 'Permission check failed.'
    });
  }
};

// IP whitelist middleware
const checkIPWhitelist = async (req, res, next) => {
  if (!req.user) {
    return next(); // Skip if not authenticated
  }

  try {
    const user = await User.findByPk(req.user.id);
    if (!user || !user.ipWhitelist || user.ipWhitelist.length === 0) {
      return next(); // No whitelist configured
    }

    const clientIP = req.ip || req.connection.remoteAddress || req.socket.remoteAddress;
    if (!user.ipWhitelist.includes(clientIP)) {
      return res.status(403).json({
        error: 'Access denied from this IP address.'
      });
    }

    next();
  } catch (error) {
    console.error('IP whitelist check error:', error);
    return res.status(500).json({
      error: 'IP whitelist check failed.'
    });
  }
};

// Account lockout check
const checkAccountLock = async (req, res, next) => {
  if (!req.user) {
    return next();
  }

  try {
    const user = await User.findByPk(req.user.id);
    if (user && user.isLocked && user.isLocked()) {
      return res.status(423).json({
        error: 'Account is temporarily locked due to too many failed login attempts.'
      });
    }
    next();
  } catch (error) {
    console.error('Account lock check error:', error);
    return res.status(500).json({
      error: 'Account lock check failed.'
    });
  }
};

// Middleware to check resource ownership or admin
const requireOwnershipOrAdmin = (resourceUserIdField = 'createdBy') => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        error: 'Authentication required.' 
      });
    }

    // Admin can access anything
    if (req.user.role === 'admin') {
      return next();
    }

    // Check ownership
    const resource = req.resource || res.locals.resource;
    if (!resource) {
      return res.status(404).json({ 
        error: 'Resource not found.' 
      });
    }

    const resourceUserId = resource[resourceUserIdField];
    const currentUserId = req.user.id;

    if (resourceUserId.toString() !== currentUserId.toString()) {
      return res.status(403).json({ 
        error: 'Access denied. You can only access your own resources.' 
      });
    }

    next();
  };
};

// Optional authentication middleware (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.startsWith('Bearer ') 
      ? authHeader.substring(7) 
      : null;

    if (!token) {
      return next(); // No token, continue without user
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(decoded.id);
    
    if (user && user.isActive) {
      req.user = {
        id: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
        role: user.role
      };
    }

    next();
  } catch (error) {
    // Invalid token, but continue without user
    next();
  }
};

module.exports = {
  authenticateToken,
  requireAdmin,
  authorizeRole,
  requirePermission,
  requirePermissions,
  requireAnyPermission,
  requireOwnershipOrAdmin,
  optionalAuth,
  checkIPWhitelist,
  checkAccountLock
};
