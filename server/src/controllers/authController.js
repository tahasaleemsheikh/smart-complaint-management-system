const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { generateToken } = require('../utils/token');
const { ROLES } = require('../utils/constants');

/**
 * POST /api/auth/register
 *
 * Always creates a plain `user`. A submitted `role` is deliberately ignored —
 * otherwise anyone could register themselves as an admin and take over the
 * system. Staff and admin accounts are created by an existing admin through
 * POST /api/users, and the first admin comes from the seed script.
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, room } = req.body;

  if (!name || !email || !password) {
    throw ApiError.badRequest('Name, email and password are all required');
  }

  const exists = await User.findOne({ email: String(email).toLowerCase() });
  if (exists) throw new ApiError(409, 'An account with that email already exists');

  const user = await User.create({
    name,
    email,
    password,
    phone,
    room,
    role: ROLES.USER,
  });

  res.status(201).json({
    success: true,
    data: { user: user.toPublic(), token: generateToken(user) },
  });
});

/** POST /api/auth/login */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw ApiError.badRequest('Email and password are required');
  }

  // `password` is select:false on the schema, so ask for it explicitly.
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');

  // Same message for "no such email" and "wrong password" so the endpoint
  // cannot be used to discover which email addresses are registered.
  if (!user || !(await user.matchPassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');

  res.json({
    success: true,
    data: { user: user.toPublic(), token: generateToken(user) },
  });
});

/** GET /api/auth/me */
const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user.toPublic() });
});

/** PUT /api/auth/me — update own profile. Role changes are not possible here. */
const updateMe = asyncHandler(async (req, res) => {
  const { name, phone, room, password, emailNotificationsEnabled } = req.body;

  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (room !== undefined) req.user.room = room;
  if (emailNotificationsEnabled !== undefined) {
    req.user.emailNotificationsEnabled = Boolean(emailNotificationsEnabled);
  }
  if (password) {
    if (String(password).length < 6) {
      throw ApiError.badRequest('Password must be at least 6 characters');
    }
    req.user.password = password; // re-hashed by the pre-save hook
  }

  await req.user.save();
  res.json({ success: true, data: req.user.toPublic() });
});

module.exports = { register, login, getMe, updateMe };
