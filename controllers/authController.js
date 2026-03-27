const User = require('../models/User');
const { generateToken, setTokenCookie, clearTokenCookie } = require('../utils/jwtUtils');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Authentication Controller
 * Handles user registration, login, profile management
 */

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phoneNumber } = req.body;

  // Check if user already exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(400, 'User already exists with this email');
  }

  // Create new user
  const user = await User.create({
    name,
    email,
    password,
    phoneNumber
  });

  // Generate JWT token
  const token = generateToken(user._id, user.email, user.role);

  // Set token cookie
  setTokenCookie(res, token);

  // Return success response
  ApiResponse.success(res, 201, 'User registered successfully', {
    user: user.getPublicProfile(),
    token
  });
});

/**
 * @desc    Login user
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user by credentials
  const user = await User.findByCredentials(email, password);
  
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  // Check if user is active
  if (!user.isActive) {
    throw new ApiError(401, 'Your account has been deactivated');
  }

  // Update last login
  user.lastLogin = new Date();
  await user.save();

  // Generate JWT token
  const token = generateToken(user._id, user.email, user.role);

  // Set token cookie
  setTokenCookie(res, token);

  // Return success response
  ApiResponse.success(res, 200, 'Login successful', {
    user: user.getPublicProfile(),
    token
  });
});

/**
 * @desc    Logout user
 * @route   POST /api/auth/logout
 * @access  Private
 */
const logout = asyncHandler(async (req, res) => {
  // Clear token cookie
  clearTokenCookie(res);
  
  ApiResponse.success(res, 200, 'Logged out successfully');
});

/**
 * @desc    Get current user profile
 * @route   GET /api/auth/profile
 * @access  Private
 */
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  ApiResponse.success(res, 200, 'Profile retrieved successfully', {
    user: user.getPublicProfile()
  });
});

/**
 * @desc    Update user profile
 * @route   PUT /api/auth/profile
 * @access  Private
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { name, phoneNumber, avatar } = req.body;
  
  const user = await User.findById(req.user.id);
  
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  // Update fields
  if (name) user.name = name;
  if (phoneNumber) user.phoneNumber = phoneNumber;
  if (avatar) user.avatar = avatar;

  await user.save();

  ApiResponse.success(res, 200, 'Profile updated successfully', {
    user: user.getPublicProfile()
  });
});

/**
 * @desc    Change password
 * @route   PUT /api/auth/change-password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user.id).select('+password');
  
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  // Verify current password
  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  // Update password
  user.password = newPassword;
  await user.save();

  ApiResponse.success(res, 200, 'Password changed successfully');
});

/**
 * @desc    Add address to user profile
 * @route   POST /api/auth/addresses
 * @access  Private
 */
const addAddress = asyncHandler(async (req, res) => {
  const { street, city, state, zipCode, country, isDefault } = req.body;

  const user = await User.findById(req.user.id);
  
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const newAddress = {
    street,
    city,
    state,
    zipCode,
    country: country || 'India',
    isDefault: isDefault || false
  };

  // If this is the default address, unset other defaults
  if (newAddress.isDefault) {
    user.addresses.forEach(addr => addr.isDefault = false);
  }

  user.addresses.push(newAddress);
  await user.save();

  ApiResponse.success(res, 201, 'Address added successfully', {
    addresses: user.addresses
  });
});

/**
 * @desc    Update address
 * @route   PUT /api/auth/addresses/:addressId
 * @access  Private
 */
const updateAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;
  const { street, city, state, zipCode, country, isDefault } = req.body;

  const user = await User.findById(req.user.id);
  
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const address = user.addresses.id(addressId);
  
  if (!address) {
    throw new ApiError(404, 'Address not found');
  }

  // Update fields
  if (street) address.street = street;
  if (city) address.city = city;
  if (state) address.state = state;
  if (zipCode) address.zipCode = zipCode;
  if (country) address.country = country;
  
  if (isDefault) {
    user.addresses.forEach(addr => addr.isDefault = false);
    address.isDefault = true;
  }

  await user.save();

  ApiResponse.success(res, 200, 'Address updated successfully', {
    addresses: user.addresses
  });
});

/**
 * @desc    Delete address
 * @route   DELETE /api/auth/addresses/:addressId
 * @access  Private
 */
const deleteAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;

  const user = await User.findById(req.user.id);
  
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const address = user.addresses.id(addressId);
  
  if (!address) {
    throw new ApiError(404, 'Address not found');
  }

  address.remove();
  await user.save();

  ApiResponse.success(res, 200, 'Address deleted successfully', {
    addresses: user.addresses
  });
});

module.exports = {
  register,
  login,
  logout,
  getProfile,
  updateProfile,
  changePassword,
  addAddress,
  updateAddress,
  deleteAddress
};
