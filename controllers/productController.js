const Product = require('../models/Product');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Product Controller
 * Handles product CRUD operations, search, and filtering
 */

/**
 * @desc    Get all products with filtering, sorting, and pagination
 * @route   GET /api/products
 * @access  Public
 */
const getProducts = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 10, 
    sort = '-createdAt',
    category,
    minPrice,
    maxPrice,
    search,
    featured,
    inStock
  } = req.query;

  // Build query
  const query = { isActive: true };

  // Category filter
  if (category) {
    query.category = category;
  }

  // Price range filter
  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = parseFloat(minPrice);
    if (maxPrice) query.price.$lte = parseFloat(maxPrice);
  }

  // Featured filter
  if (featured === 'true') {
    query.isFeatured = true;
  }

  // Stock filter
  if (inStock === 'true') {
    query['inventory.quantity'] = { $gt: 0 };
  }

  // Search filter
  let searchQuery = Product.find(query);
  
  if (search) {
    searchQuery = Product.find(
      { ...query, $text: { $search: search } },
      { score: { $meta: 'textScore' } }
    ).sort({ score: { $meta: 'textScore' } });
  } else {
    searchQuery = searchQuery.sort(sort);
  }

  // Pagination
  const skip = (parseInt(page) - 1) * parseInt(limit);
  
  // Execute query
  const products = await searchQuery
    .skip(skip)
    .limit(parseInt(limit))
    .lean();

  // Get total count
  const total = await Product.countDocuments(query);

  ApiResponse.paginated(res, products, parseInt(page), parseInt(limit), total);
});

/**
 * @desc    Get single product by ID
 * @route   GET /api/products/:id
 * @access  Public
 */
const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('reviews.user', 'name avatar');

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  ApiResponse.success(res, 200, 'Product retrieved successfully', { product });
});

/**
 * @desc    Create new product
 * @route   POST /api/products
 * @access  Private/Admin
 */
const createProduct = asyncHandler(async (req, res) => {
  const productData = req.body;
  
  // Generate SKU if not provided
  if (!productData.sku) {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.random().toString(36).substring(2, 5).toUpperCase();
    productData.sku = `NS-${timestamp}-${random}`;
  }

  const product = await Product.create(productData);

  ApiResponse.success(res, 201, 'Product created successfully', { product });
});

/**
 * @desc    Update product
 * @route   PUT /api/products/:id
 * @access  Private/Admin
 */
const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // Update fields
  const updatedProduct = await Product.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  );

  ApiResponse.success(res, 200, 'Product updated successfully', { 
    product: updatedProduct 
  });
});

/**
 * @desc    Delete product (soft delete)
 * @route   DELETE /api/products/:id
 * @access  Private/Admin
 */
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // Soft delete
  product.isActive = false;
  await product.save();

  ApiResponse.success(res, 200, 'Product deleted successfully');
});

/**
 * @desc    Get featured products
 * @route   GET /api/products/featured
 * @access  Public
 */
const getFeaturedProducts = asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit) || 10;
  
  const products = await Product.getFeatured(limit);

  ApiResponse.success(res, 200, 'Featured products retrieved', { products });
});

/**
 * @desc    Search products
 * @route   GET /api/products/search
 * @access  Public
 */
const searchProducts = asyncHandler(async (req, res) => {
  const { q, page = 1, limit = 10 } = req.query;

  if (!q) {
    throw new ApiError(400, 'Search query is required');
  }

  const { products, total } = await Product.search(q, { 
    page: parseInt(page), 
    limit: parseInt(limit) 
  });

  ApiResponse.paginated(res, products, parseInt(page), parseInt(limit), total);
});

/**
 * @desc    Get products by category
 * @route   GET /api/products/category/:category
 * @access  Public
 */
const getProductsByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  const { page = 1, limit = 10 } = req.query;

  const products = await Product.find({ 
    category, 
    isActive: true 
  })
    .sort('-createdAt')
    .skip((parseInt(page) - 1) * parseInt(limit))
    .limit(parseInt(limit));

  const total = await Product.countDocuments({ category, isActive: true });

  ApiResponse.paginated(res, products, parseInt(page), parseInt(limit), total);
});

/**
 * @desc    Add product review
 * @route   POST /api/products/:id/reviews
 * @access  Private
 */
const addReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const productId = req.params.id;
  const userId = req.user.id;

  const product = await Product.findById(productId);

  if (!product) {
    throw new ApiError(404, 'Product not found');
  }

  // Check if user already reviewed
  const existingReview = product.reviews.find(
    review => review.user.toString() === userId
  );

  if (existingReview) {
    throw new ApiError(400, 'You have already reviewed this product');
  }

  // Add review
  product.reviews.push({
    user: userId,
    rating,
    comment
  });

  // Update ratings
  const totalRatings = product.reviews.reduce((sum, review) => sum + review.rating, 0);
  product.ratings.average = totalRatings / product.reviews.length;
  product.ratings.count = product.reviews.length;

  await product.save();

  ApiResponse.success(res, 201, 'Review added successfully', { product });
});

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  getFeaturedProducts,
  searchProducts,
  getProductsByCategory,
  addReview
};
