const Order = require('../models/Order');
const Product = require('../models/Product');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Order Controller
 * Handles order creation, management, and tracking
 */

/**
 * @desc    Create new order
 * @route   POST /api/orders
 * @access  Private
 */
const createOrder = asyncHandler(async (req, res) => {
  const { 
    orderItems, 
    shippingAddress, 
    billingAddress, 
    paymentInfo,
    notes 
  } = req.body;

  // Validate products and calculate prices
  let itemsPrice = 0;
  const validatedItems = [];

  for (const item of orderItems) {
    const product = await Product.findById(item.product);
    
    if (!product) {
      throw new ApiError(404, `Product not found: ${item.product}`);
    }

    if (!product.isInStock(item.quantity)) {
      throw new ApiError(400, `${product.name} is out of stock or insufficient quantity`);
    }

    const itemPrice = product.price * item.quantity;
    itemsPrice += itemPrice;

    validatedItems.push({
      product: product._id,
      name: product.name,
      image: product.images[0]?.url || '',
      price: product.price,
      quantity: item.quantity,
      variant: item.variant || null
    });

    // Reduce inventory
    await product.reduceInventory(item.quantity);
  }

  // Calculate prices
  const taxPrice = parseFloat((itemsPrice * 0.18).toFixed(2));
  const shippingPrice = itemsPrice > 1000 ? 0 : 50;
  const totalPrice = parseFloat((itemsPrice + taxPrice + shippingPrice).toFixed(2));

  // Create order
  const order = await Order.create({
    user: req.user.id,
    orderItems: validatedItems,
    shippingAddress,
    billingAddress: billingAddress || shippingAddress,
    paymentInfo,
    prices: {
      itemsPrice,
      taxPrice,
      shippingPrice,
      totalPrice
    },
    notes: {
      customer: notes || ''
    }
  });

  ApiResponse.success(res, 201, 'Order placed successfully', { order });
});

/**
 * @desc    Get user orders
 * @route   GET /api/orders/my-orders
 * @access  Private
 */
const getMyOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;

  const { orders, total } = await Order.getUserOrders(req.user.id, {
    page: parseInt(page),
    limit: parseInt(limit)
  });

  ApiResponse.paginated(res, orders, parseInt(page), parseInt(limit), total);
});

/**
 * @desc    Get order by ID
 * @route   GET /api/orders/:id
 * @access  Private
 */
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('user', 'name email')
    .populate('orderItems.product', 'name images');

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  // Check if user owns the order or is admin
  if (order.user._id.toString() !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not authorized to view this order');
  }

  ApiResponse.success(res, 200, 'Order retrieved successfully', { order });
});

/**
 * @desc    Update order status
 * @route   PUT /api/orders/:id/status
 * @access  Private/Admin
 */
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const order = await Order.findById(req.params.id);

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  order.orderStatus = status;

  // Update related fields based on status
  if (status === 'shipped') {
    order.shippingInfo.shippedAt = new Date();
  } else if (status === 'delivered') {
    await order.markAsDelivered();
  }

  await order.save();

  ApiResponse.success(res, 200, 'Order status updated', { order });
});

/**
 * @desc    Cancel order
 * @route   PUT /api/orders/:id/cancel
 * @access  Private
 */
const cancelOrder = asyncHandler(async (req, res) => {
  const { reason } = req.body;
  const order = await Order.findById(req.params.id);

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  // Check if user owns the order
  if (order.user.toString() !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not authorized to cancel this order');
  }

  // Check if order can be cancelled
  if (order.orderStatus === 'delivered') {
    throw new ApiError(400, 'Cannot cancel delivered order');
  }

  if (order.orderStatus === 'cancelled') {
    throw new ApiError(400, 'Order is already cancelled');
  }

  // Restore inventory
  for (const item of order.orderItems) {
    const product = await Product.findById(item.product);
    if (product) {
      product.inventory.quantity += item.quantity;
      await product.save();
    }
  }

  await order.cancel(reason);

  ApiResponse.success(res, 200, 'Order cancelled successfully', { order });
});

/**
 * @desc    Get all orders (Admin)
 * @route   GET /api/orders
 * @access  Private/Admin
 */
const getAllOrders = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 10, 
    status,
    sort = '-createdAt'
  } = req.query;

  const query = {};
  if (status) query.orderStatus = status;

  const orders = await Order.find(query)
    .populate('user', 'name email')
    .sort(sort)
    .skip((parseInt(page) - 1) * parseInt(limit))
    .limit(parseInt(limit));

  const total = await Order.countDocuments(query);

  ApiResponse.paginated(res, orders, parseInt(page), parseInt(limit), total);
});

/**
 * @desc    Get order statistics (Admin)
 * @route   GET /api/orders/statistics
 * @access  Private/Admin
 */
const getOrderStatistics = asyncHandler(async (req, res) => {
  const stats = await Order.getStatistics();
  
  // Get additional stats
  const statusCounts = await Order.aggregate([
    { $group: { _id: '$orderStatus', count: { $sum: 1 } } }
  ]);

  const recentOrders = await Order.find()
    .sort('-createdAt')
    .limit(5)
    .populate('user', 'name');

  ApiResponse.success(res, 200, 'Statistics retrieved', {
    statistics: stats,
    statusCounts,
    recentOrders
  });
});

/**
 * @desc    Update payment status
 * @route   PUT /api/orders/:id/payment
 * @access  Private/Admin
 */
const updatePaymentStatus = asyncHandler(async (req, res) => {
  const { status, transactionId } = req.body;
  const order = await Order.findById(req.params.id);

  if (!order) {
    throw new ApiError(404, 'Order not found');
  }

  order.paymentInfo.status = status;
  
  if (transactionId) {
    order.paymentInfo.transactionId = transactionId;
  }
  
  if (status === 'completed') {
    order.paymentInfo.paidAt = new Date();
  }

  await order.save();

  ApiResponse.success(res, 200, 'Payment status updated', { order });
});

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  getAllOrders,
  getOrderStatistics,
  updatePaymentStatus
};
