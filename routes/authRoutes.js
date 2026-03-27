const express = require('express');
const router = express.Router();

const {
  register,
  login,
  logout,
  getProfile,
  updateProfile,
  changePassword,
  addAddress,
  updateAddress,
  deleteAddress
} = require('../controllers/authController');

const { authenticate } = require('../middleware/auth');
const { authValidators } = require('../middleware/validator');
const { authLimiter } = require('../middleware/rateLimiter');

/**
 * Authentication Routes
 * Base path: /api/auth
 */

// Public routes with rate limiting
router.post('/register', authLimiter, authValidators.register, register);
router.post('/login', authLimiter, authValidators.login, login);

// Protected routes
router.post('/logout', authenticate, logout);
router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, updateProfile);
router.put('/change-password', authenticate, changePassword);

// Address management routes
router.post('/addresses', authenticate, addAddress);
router.put('/addresses/:addressId', authenticate, updateAddress);
router.delete('/addresses/:addressId', authenticate, deleteAddress);

module.exports = router;
