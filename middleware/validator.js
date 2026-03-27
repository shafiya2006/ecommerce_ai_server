const { body, param, query, validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Validation Middleware
 * Handles request validation using express-validator
 */

/**
 * Process validation results
 */
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const extractedErrors = errors.array().map(err => ({
      field: err.path,
      message: err.msg
    }));
    
    throw new ApiError(400, 'Validation failed', true, null);
  }
  
  next();
};

/**
 * Auth Validators
 */
const authValidators = {
  register: [
    body('name')
      .trim()
      .notEmpty().withMessage('Name is required')
      .isLength({ min: 2, max: 50 }).withMessage('Name must be 2-50 characters'),
    body('email')
      .trim()
      .notEmpty().withMessage('Email is required')
      .isEmail().withMessage('Please provide a valid email')
      .normalizeEmail(),
    body('password')
      .notEmpty().withMessage('Password is required')
      .isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('phoneNumber')
      .notEmpty().withMessage('Phone number is required')
      .matches(/^\d{10}$/).withMessage('Please provide a valid 10-digit phone number'),
    handleValidationErrors
  ],
  
  login: [
    body('email')
      .trim()
      .notEmpty().withMessage('Email is required')
      .isEmail().withMessage('Please provide a valid email')
      .normalizeEmail(),
    body('password')
      .notEmpty().withMessage('Password is required'),
    handleValidationErrors
  ]
};

/**
 * Product Validators
 */
const productValidators = {
  create: [
    body('name')
      .trim()
      .notEmpty().withMessage('Product name is required')
      .isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
    body('description')
      .trim()
      .notEmpty().withMessage('Description is required')
      .isLength({ max: 2000 }).withMessage('Description cannot exceed 2000 characters'),
    body('price')
      .notEmpty().withMessage('Price is required')
      .isFloat({ min: 0 }).withMessage('Price must be a positive number'),
    body('category')
      .notEmpty().withMessage('Category is required')
      .isIn([
        'electronics', 'clothing', 'footwear', 'accessories', 
        'home', 'sports', 'books', 'beauty', 'toys', 'other'
      ]).withMessage('Invalid category'),
    body('inventory.quantity')
      .optional()
      .isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer'),
    handleValidationErrors
  ],
  
  update: [
    param('id')
      .isMongoId().withMessage('Invalid product ID'),
    body('name')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
    body('price')
      .optional()
      .isFloat({ min: 0 }).withMessage('Price must be a positive number'),
    handleValidationErrors
  ],
  
  getById: [
    param('id')
      .isMongoId().withMessage('Invalid product ID'),
    handleValidationErrors
  ],
  
  list: [
    query('page')
      .optional()
      .isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 }).withMessage('Limit must be 1-100'),
    query('category')
      .optional()
      .isIn([
        'electronics', 'clothing', 'footwear', 'accessories', 
        'home', 'sports', 'books', 'beauty', 'toys', 'other'
      ]).withMessage('Invalid category'),
    query('minPrice')
      .optional()
      .isFloat({ min: 0 }).withMessage('Min price must be positive'),
    query('maxPrice')
      .optional()
      .isFloat({ min: 0 }).withMessage('Max price must be positive'),
    handleValidationErrors
  ]
};

/**
 * Order Validators
 */
const orderValidators = {
  create: [
    body('orderItems')
      .isArray({ min: 1 }).withMessage('Order must contain at least one item'),
    body('orderItems.*.product')
      .notEmpty().withMessage('Product ID is required')
      .isMongoId().withMessage('Invalid product ID'),
    body('orderItems.*.quantity')
      .notEmpty().withMessage('Quantity is required')
      .isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
    body('shippingAddress')
      .notEmpty().withMessage('Shipping address is required'),
    body('shippingAddress.street')
      .notEmpty().withMessage('Street is required'),
    body('shippingAddress.city')
      .notEmpty().withMessage('City is required'),
    body('shippingAddress.state')
      .notEmpty().withMessage('State is required'),
    body('shippingAddress.zipCode')
      .notEmpty().withMessage('Zip code is required'),
    body('paymentInfo.method')
      .notEmpty().withMessage('Payment method is required')
      .isIn(['card', 'upi', 'cod', 'wallet', 'netbanking'])
      .withMessage('Invalid payment method'),
    handleValidationErrors
  ],
  
  getById: [
    param('id')
      .isMongoId().withMessage('Invalid order ID'),
    handleValidationErrors
  ],
  
  updateStatus: [
    param('id')
      .isMongoId().withMessage('Invalid order ID'),
    body('status')
      .notEmpty().withMessage('Status is required')
      .isIn(['pending', 'processing', 'shipped', 'delivered', 'cancelled'])
      .withMessage('Invalid status'),
    handleValidationErrors
  ]
};

module.exports = {
  authValidators,
  productValidators,
  orderValidators,
  handleValidationErrors
};
