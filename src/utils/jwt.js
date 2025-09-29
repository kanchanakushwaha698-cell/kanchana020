const jwt = require('jsonwebtoken');

/**
 * Generate JWT token for user
 * @param {Object} user - User object with id and other details
 * @returns {string} JWT token
 */
const generateToken = (user) => {
  const payload = {
    id: user._id || user.id,
    email: user.email,
    role: user.role || 'user'
  };

  const options = {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    issuer: 'your-app-name', // Replace with your app name
    audience: 'your-app-users'
  };

  return jwt.sign(payload, process.env.JWT_SECRET, options);
};

/**
 * Verify JWT token
 * @param {string} token - JWT token to verify
 * @returns {Object} Decoded token payload
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'your-app-name',
      audience: 'your-app-users'
    });
  } catch (error) {
    throw error;
  }
};

/**
 * Generate refresh token (longer expiry)
 * @param {Object} user - User object
 * @returns {string} Refresh token
 */
const generateRefreshToken = (user) => {
  const payload = {
    id: user._id || user.id,
    type: 'refresh'
  };

  const options = {
    expiresIn: '30d', // Refresh tokens last longer
    issuer: 'your-app-name',
    audience: 'your-app-users'
  };

  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, options);
};

module.exports = {
  generateToken,
  verifyToken,
  generateRefreshToken
};