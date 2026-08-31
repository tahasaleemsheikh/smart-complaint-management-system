const User = require('../models/User');
const { verifyToken } = require('../utils/token');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/**
 * Verify the bearer token and attach the live user document to the request.
 *
 * The user is re-read from the database on every request rather than trusted
 * from the token payload, so a deactivated account or a changed role takes
 * effect immediately instead of when the token happens to expire.
 */
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Not authorized — no token provided');
  }

  let decoded;
  try {
    decoded = verifyToken(header.slice(7));
  } catch (err) {
    throw ApiError.unauthorized('Not authorized — token is invalid or expired');
  }

  const user = await User.findById(decoded.id);
  if (!user) throw ApiError.unauthorized('The account for this token no longer exists');
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');

  req.user = user;
  next();
});

/**
 * Restrict a route to specific roles. Always used after `protect`.
 * Example:  router.put('/:id/assign', protect, requireRole('admin'), assign)
 */
const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Not authorized'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(`This action requires the role: ${roles.join(' or ')}`)
      );
    }
    return next();
  };

module.exports = { protect, requireRole };
