const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  verifyRefreshToken,
  REFRESH_TOKEN_DAYS,
} = require('../utils/token');
const { ROLES } = require('../utils/constants');
const { logAudit, getClientIp } = require('../utils/auditLog');

/**
 * Helper to store a hashed refresh token on a user document
 */
function addRefreshToken(user, rawToken, req) {
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
  const userAgent = req.headers['user-agent'] || 'Unknown';
  const ipAddress = getClientIp(req);

  // Prune expired tokens and keep last 5 active sessions
  const validTokens = (user.refreshTokens || []).filter(
    (t) => t.expiresAt > new Date()
  );

  validTokens.push({ tokenHash, expiresAt, userAgent, ipAddress });
  user.refreshTokens = validTokens.slice(-5);
}

/**
 * POST /api/auth/register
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

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  addRefreshToken(user, refreshToken, req);
  await user.save();

  logAudit({
    actor: user._id,
    action: 'user_registered',
    resourceType: 'User',
    resourceId: user._id,
    changes: { after: { email: user.email, name: user.name } },
    ipAddress: getClientIp(req),
  });

  res.status(201).json({
    success: true,
    data: {
      user: user.toPublic(),
      token: accessToken,
      refreshToken,
    },
  });
});

/**
 * POST /api/auth/login
 * Enforces account lockout after 5 consecutive failed attempts.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw ApiError.badRequest('Email and password are required');
  }

  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');

  if (!user) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  // Check account lockout
  if (user.isLocked()) {
    const remainingMin = Math.ceil((user.lockUntil.getTime() - Date.now()) / (60 * 1000));
    logAudit({
      actor: user._id,
      action: 'login_locked_attempt',
      resourceType: 'User',
      resourceId: user._id,
      changes: { remainingMinutes: remainingMin },
      ipAddress: getClientIp(req),
    });
    throw ApiError.forbidden(
      `Account is temporarily locked due to repeated failed logins. Please try again in ${remainingMin} minute(s) or contact administrator.`
    );
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    await user.incLoginAttempts();
    logAudit({
      actor: user._id,
      action: 'login_failed',
      resourceType: 'User',
      resourceId: user._id,
      changes: { attempt: user.failedLoginAttempts },
      ipAddress: getClientIp(req),
    });

    if (user.isLocked()) {
      throw ApiError.forbidden(
        'Account locked for 15 minutes due to 5 consecutive failed login attempts.'
      );
    }

    const attemptsLeft = User.MAX_FAILED_ATTEMPTS - (user.failedLoginAttempts || 0);
    throw ApiError.unauthorized(
      `Invalid email or password. ${attemptsLeft} attempt(s) remaining before temporary lockout.`
    );
  }

  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');

  // Reset failed attempts on success
  await user.resetLoginAttempts();

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  addRefreshToken(user, refreshToken, req);
  await user.save();

  logAudit({
    actor: user._id,
    action: 'login_success',
    resourceType: 'User',
    resourceId: user._id,
    ipAddress: getClientIp(req),
  });

  res.json({
    success: true,
    data: {
      user: user.toPublic(),
      token: accessToken,
      refreshToken,
    },
  });
});

/**
 * POST /api/auth/refresh
 * Refresh-Token Rotation with reuse detection.
 */
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken: incomingToken } = req.body;

  if (!incomingToken) {
    throw ApiError.badRequest('Refresh token is required');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingToken);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('User not found or account deactivated');
  }

  const incomingHash = hashToken(incomingToken);
  const tokenIndex = (user.refreshTokens || []).findIndex(
    (t) => t.tokenHash === incomingHash
  );

  // REUSE DETECTION: If a decoded refresh token was already rotated/removed, revoke ALL sessions
  if (tokenIndex === -1) {
    user.refreshTokens = [];
    await user.save();
    logAudit({
      actor: user._id,
      action: 'refresh_token_reuse_detected',
      resourceType: 'User',
      resourceId: user._id,
      changes: { warning: 'All sessions revoked due to reuse detection' },
      ipAddress: getClientIp(req),
    });
    throw ApiError.forbidden('Suspicious session activity detected. Please log in again.');
  }

  // Remove the old token (Rotate)
  user.refreshTokens.splice(tokenIndex, 1);

  // Issue new pair
  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);
  addRefreshToken(user, newRefreshToken, req);
  await user.save();

  res.json({
    success: true,
    data: {
      token: newAccessToken,
      refreshToken: newRefreshToken,
    },
  });
});

/**
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  const { refreshToken: incomingToken } = req.body;

  if (incomingToken && req.user) {
    const incomingHash = hashToken(incomingToken);
    req.user.refreshTokens = (req.user.refreshTokens || []).filter(
      (t) => t.tokenHash !== incomingHash
    );
    await req.user.save();
  }

  res.json({ success: true, message: 'Logged out successfully' });
});

/**
 * POST /api/auth/unlock/:id  (Admin only)
 */
const unlockUser = asyncHandler(async (req, res) => {
  const targetUser = await User.findById(req.params.id);
  if (!targetUser) throw ApiError.notFound('User not found');

  await targetUser.resetLoginAttempts();

  logAudit({
    actor: req.user._id,
    action: 'account_unlocked_by_admin',
    resourceType: 'User',
    resourceId: targetUser._id,
    changes: { email: targetUser.email },
    ipAddress: getClientIp(req),
  });

  res.json({
    success: true,
    message: `Account for ${targetUser.name} (${targetUser.email}) unlocked successfully.`,
    data: targetUser.toPublic(),
  });
});

/** GET /api/auth/me */
const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user.toPublic() });
});

/** PUT /api/auth/me */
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
    req.user.password = password;
  }

  await req.user.save();
  res.json({ success: true, data: req.user.toPublic() });
});

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  unlockUser,
  getMe,
  updateMe,
};
