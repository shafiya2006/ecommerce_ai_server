const express = require('express');
const router = express.Router();

const {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  getAllOrders,
  getOrderStatistics,
  updatePaymentStatus
} = require('../controllers/orderController');

const { authenticate, adminOnly } = require('../middleware/auth');
const { orderValidators } = require('../middleware/validator');

/**
 * Order Routes
 * Base path: /api/orders
 */

// User routes (Protected)
router.post('/', authenticate, orderValidators.create, createOrder);
router.get('/my-orders', authenticate, getMyOrders);
router.get('/:id', authenticate, orderValidators.getById, getOrderById);
router.put('/:id/cancel', authenticate, cancelOrder);

// Admin routes
router.get('/', authenticate, adminOnly, getAllOrders);
router.get('/statistics/all', authenticate, adminOnly, getOrderStatistics);
router.put('/:id/status', authenticate, adminOnly, orderValidators.updateStatus, updateOrderStatus);
router.put('/:id/payment', authenticate, adminOnly, updatePaymentStatus);

module.exports = router;
