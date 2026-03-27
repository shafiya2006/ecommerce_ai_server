const mongoose = require('mongoose');

/**
 * Order Model Schema
 * Defines the structure for order documents in the ecommerseai database
 */

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  image: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  variant: {
    name: { type: String },
    option: { type: String }
  }
}, { _id: true });

const shippingAddressSchema = new mongoose.Schema({
  street: {
    type: String,
    required: true
  },
  city: {
    type: String,
    required: true
  },
  state: {
    type: String,
    required: true
  },
  zipCode: {
    type: String,
    required: true
  },
  country: {
    type: String,
    default: 'India'
  }
}, { _id: false });

const paymentInfoSchema = new mongoose.Schema({
  method: {
    type: String,
    required: true,
    enum: ['card', 'upi', 'cod', 'wallet', 'netbanking']
  },
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  transactionId: {
    type: String,
    default: null
  },
  paidAt: {
    type: Date,
    default: null
  }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  orderItems: [orderItemSchema],
  shippingAddress: shippingAddressSchema,
  billingAddress: shippingAddressSchema,
  paymentInfo: paymentInfoSchema,
  prices: {
    itemsPrice: {
      type: Number,
      required: true,
      default: 0
    },
    taxPrice: {
      type: Number,
      required: true,
      default: 0
    },
    shippingPrice: {
      type: Number,
      required: true,
      default: 0
    },
    discountPrice: {
      type: Number,
      default: 0
    },
    totalPrice: {
      type: Number,
      required: true,
      default: 0
    }
  },
  orderStatus: {
    type: String,
    enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'],
    default: 'pending'
  },
  shippingInfo: {
    carrier: { type: String, default: null },
    trackingNumber: { type: String, default: null },
    estimatedDelivery: { type: Date, default: null },
    shippedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null }
  },
  notes: {
    customer: { type: String, maxlength: 500 },
    internal: { type: String, maxlength: 500 }
  },
  isDelivered: {
    type: Boolean,
    default: false
  },
  deliveredAt: {
    type: Date,
    default: null
  },
  cancelledAt: {
    type: Date,
    default: null
  },
  cancelReason: {
    type: String,
    maxlength: 500
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1 });
orderSchema.index({ 'paymentInfo.status': 1 });
orderSchema.index({ createdAt: -1 });

// Pre-save middleware to calculate prices
orderSchema.pre('save', async function(next) {
  if (this.isModified('orderItems')) {
    // Calculate items price
    this.prices.itemsPrice = this.orderItems.reduce(
      (acc, item) => acc + item.price * item.quantity, 
      0
    );
    
    // Calculate tax (assuming 18% GST)
    this.prices.taxPrice = parseFloat((this.prices.itemsPrice * 0.18).toFixed(2));
    
    // Calculate shipping (free over ₹1000)
    this.prices.shippingPrice = this.prices.itemsPrice > 1000 ? 0 : 50;
    
    // Calculate total
    this.prices.totalPrice = parseFloat((
      this.prices.itemsPrice + 
      this.prices.taxPrice + 
      this.prices.shippingPrice - 
      this.prices.discountPrice
    ).toFixed(2));
  }
  
  next();
});

// Instance method to mark as delivered
orderSchema.methods.markAsDelivered = async function() {
  this.isDelivered = true;
  this.deliveredAt = new Date();
  this.orderStatus = 'delivered';
  this.shippingInfo.deliveredAt = new Date();
  await this.save();
};

// Instance method to cancel order
orderSchema.methods.cancel = async function(reason) {
  if (this.orderStatus === 'delivered') {
    throw new Error('Cannot cancel delivered order');
  }
  
  this.orderStatus = 'cancelled';
  this.cancelledAt = new Date();
  this.cancelReason = reason;
  await this.save();
};

// Static method to get user's orders
orderSchema.statics.getUserOrders = async function(userId, options = {}) {
  const { page = 1, limit = 10 } = options;
  
  const orders = await this.find({ user: userId })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('orderItems.product', 'name images');
    
  const total = await this.countDocuments({ user: userId });
  
  return { orders, total, page, limit };
};

// Static method to get order statistics
orderSchema.statics.getStatistics = async function() {
  const stats = await this.aggregate([
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalRevenue: { $sum: '$prices.totalPrice' },
        avgOrderValue: { $avg: '$prices.totalPrice' }
      }
    }
  ]);
  
  return stats[0] || { totalOrders: 0, totalRevenue: 0, avgOrderValue: 0 };
};

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;
