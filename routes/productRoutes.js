const express = require('express');
const router = express.Router();

const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getFeaturedProducts,
  searchProducts,
  getProductsByCategory,
  addReview
} = require('../controllers/productController');

const { authenticate, adminOnly } = require('../middleware/auth');
const { productValidators } = require('../middleware/validator');

/**
 * Product Routes
 * Base path: /api/products
 */

// Public routes
router.get('/', productValidators.list, getProducts);
router.get('/featured', getFeaturedProducts);
router.get('/search', searchProducts);
router.get('/category/:category', getProductsByCategory);
router.get('/:id', productValidators.getById, getProductById);

// Protected routes (Admin only for modifications)
router.post('/', authenticate, adminOnly, productValidators.create, createProduct);
router.put('/:id', authenticate, adminOnly, productValidators.update, updateProduct);
router.delete('/:id', authenticate, adminOnly, deleteProduct);

// Review routes (Authenticated users)
router.post('/:id/reviews', authenticate, addReview);

module.exports = router;
