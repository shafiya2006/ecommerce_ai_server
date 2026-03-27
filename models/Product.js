const mongoose = require('mongoose');

/**
 * Product Model Schema
 * Defines the structure for product documents in the ecommerseai database
 */

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide a product name'],
    trim: true,
    maxlength: [100, 'Product name cannot exceed 100 characters'],
    minlength: [2, 'Product name must be at least 2 characters']
  },
  description: {
    type: String,
    required: [true, 'Please provide a product description'],
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  price: {
    type: Number,
    required: [true, 'Please provide a product price'],
    min: [0, 'Price cannot be negative']
  },
  comparePrice: {
    type: Number,
    min: [0, 'Compare price cannot be negative'],
    default: null
  },
  images: [{
    url: { type: String, required: true },
    alt: { type: String, default: '' }
  }],
  category: {
    type: String,
    required: [true, 'Please provide a product category'],
    enum: [
      'electronics',
      'clothing',
      'footwear',
      'accessories',
      'home',
      'sports',
      'books',
      'beauty',
      'toys',
      'other'
    ]
  },
  subcategory: {
    type: String,
    trim: true
  },
  brand: {
    type: String,
    trim: true,
    default: null
  },
  sku: {
    type: String,
    unique: true,
    sparse: true
  },
  inventory: {
    quantity: {
      type: Number,
      required: [true, 'Please provide inventory quantity'],
      min: [0, 'Quantity cannot be negative'],
      default: 0
    },
    lowStockThreshold: {
      type: Number,
      default: 5
    }
  },
  attributes: [{
    name: { type: String, required: true },
    value: { type: String, required: true }
  }],
  variants: [{
    name: { type: String, required: true },
    options: [{ type: String }],
    priceAdjustment: { type: Number, default: 0 }
  }],
  ratings: {
    average: {
      type: Number,
      min: [0, 'Rating cannot be less than 0'],
      max: [5, 'Rating cannot exceed 5'],
      default: 0
    },
    count: {
      type: Number,
      default: 0
    }
  },
  reviews: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now }
  }],
  tags: [{
    type: String,
    trim: true
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  weight: {
    type: Number, // in grams
    default: null
  },
  dimensions: {
    length: { type: Number, default: null },
    width: { type: Number, default: null },
    height: { type: Number, default: null }
  },
  seo: {
    title: { type: String, maxlength: 70 },
    description: { type: String, maxlength: 160 },
    keywords: [{ type: String }]
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster queries
productSchema.index({ name: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1 });
productSchema.index({ price: 1 });
productSchema.index({ isActive: 1 });
productSchema.index({ isFeatured: 1 });
productSchema.index({ createdAt: -1 });

// Virtual for discount percentage
productSchema.virtual('discountPercentage').get(function() {
  if (this.comparePrice && this.comparePrice > this.price) {
    return Math.round(((this.comparePrice - this.price) / this.comparePrice) * 100);
  }
  return 0;
});

// Virtual for stock status
productSchema.virtual('stockStatus').get(function() {
  if (this.inventory.quantity === 0) return 'out_of_stock';
  if (this.inventory.quantity <= this.inventory.lowStockThreshold) return 'low_stock';
  return 'in_stock';
});

// Method to check if product is in stock
productSchema.methods.isInStock = function(quantity = 1) {
  return this.inventory.quantity >= quantity;
};

// Method to reduce inventory
productSchema.methods.reduceInventory = async function(quantity) {
  if (this.inventory.quantity < quantity) {
    throw new Error('Insufficient inventory');
  }
  this.inventory.quantity -= quantity;
  await this.save();
};

// Static method to get featured products
productSchema.statics.getFeatured = async function(limit = 10) {
  return await this.find({ isActive: true, isFeatured: true })
    .limit(limit)
    .sort({ createdAt: -1 });
};

// Static method to search products
productSchema.statics.search = async function(query, options = {}) {
  const { page = 1, limit = 10, sort = '-createdAt' } = options;
  
  const searchQuery = {
    $text: { $search: query },
    isActive: true
  };
  
  const products = await this.find(searchQuery)
    .sort({ score: { $meta: 'textScore' } })
    .skip((page - 1) * limit)
    .limit(limit);
    
  const total = await this.countDocuments(searchQuery);
  
  return { products, total, page, limit };
};

const Product = mongoose.model('Product', productSchema);

module.exports = Product;
