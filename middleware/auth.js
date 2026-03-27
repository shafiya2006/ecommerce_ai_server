const { verifyToken, extractToken } = require('../utils/jwtUtils');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Authentication Middleware
 * Protects routes by verifying JWT tokens
 */

/**
 * Main authentication middleware
 * Verifies JWT token and attaches user to request
 */
const authenticate = asyncHandler(async (req, res, next) => {
  // Extract token from request
  const token = extractToken(req);
  
  if (!token) {
    throw new ApiError(401, 'Access denied. No token provided.');
  }
  
  try {
    // Verify token
    const decoded = verifyToken(token);
    
    // Find user by ID
    const user = await User.findById(decoded.userId);
    
    if (!user) {
      throw new ApiError(401, 'User not found. Token may be invalid.');
    }
    
    if (!user.isActive) {
      throw new ApiError(401, 'User account is deactivated.');
    }
    
    // Attach user info to request
    req.user = {
      id: user._id,
      email: user.email,
      role: user.role,
      name: user.name
    };
    
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      throw new ApiError(401, 'Invalid token.');
    }
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Token expired. Please login again.');
    }
    throw error;
  }
});

/**
 * Optional authentication middleware
 * Attaches user to request if token is valid, but doesn't require it
 */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = extractToken(req);
  
  if (token) {
    try {
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.userId);
      
      if (user && user.isActive) {
        req.user = {
          id: user._id,
          email: user.email,
          role: user.role,
          name: user.name
        };
      }
    } catch (error) {
      // Silently ignore token errors for optional auth
      req.user = null;
    }
  }
  
  next();
});

/**
 * Role-based authorization middleware
 * Restricts access to specific roles
 * @param  {...string} roles - Allowed roles
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      throw new ApiError(401, 'Authentication required.');
    }
    
    if (!roles.includes(req.user.role)) {
      throw new ApiError(403, `Access denied. Required role: ${roles.join(' or ')}`);
    }
    
    next();
  };
};

/**
 * Admin-only middleware shortcut
 */
const adminOnly = authorize('admin');

/**
 * Admin or moderator middleware shortcut
 */
const adminOrModerator = authorize('admin', 'moderator');

module.exports = {
  authenticate,
  optionalAuth,
  authorize,
  adminOnly,
  adminOrModerator
};
