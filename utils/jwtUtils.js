const jwt = require('jsonwebtoken');

/**
 * JWT Utility Functions
 * Handles token generation, verification, and cookie management
 */

/**
 * Generate JWT Token
 * @param {string} userId - User's MongoDB ID
 * @param {string} email - User's email
 * @param {string} role - User's role
 * @returns {string} JWT Token
 */
const generateToken = (userId, email, role) => {
  return jwt.sign(
    { 
      userId, 
      email, 
      role 
    },
    process.env.JWT_SECRET,
    { 
      expiresIn: process.env.JWT_EXPIRE || '7d',
      issuer: 'nova-store-api',
      audience: 'nova-store-client'
    }
  );
};

/**
 * Verify JWT Token
 * @param {string} token - JWT Token to verify
 * @returns {Object} Decoded token payload
 * @throws {Error} If token is invalid or expired
 */
const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

/**
 * Extract token from request headers or cookies
 * @param {Object} req - Express request object
 * @returns {string|null} JWT Token or null
 */
const extractToken = (req) => {
  // Check Authorization header
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization.split(' ')[1];
  }
  
  // Check cookies
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  
  return null;
};

/**
 * Set JWT Cookie
 * @param {Object} res - Express response object
 * @param {string} token - JWT Token
 */
const setTokenCookie = (res, token) => {
  const options = {
    expires: new Date(
      Date.now() + (process.env.JWT_COOKIE_EXPIRE || 7) * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  };
  
  res.cookie('token', token, options);
};

/**
 * Clear JWT Cookie
 * @param {Object} res - Express response object
 */
const clearTokenCookie = (res) => {
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true
  });
};

module.exports = {
  generateToken,
  verifyToken,
  extractToken,
  setTokenCookie,
  clearTokenCookie
};
