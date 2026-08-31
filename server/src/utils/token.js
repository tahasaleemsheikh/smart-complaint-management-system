const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const ACCESS_TOKEN_EXPIRY = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_TOKEN_EXPIRY = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
const REFRESH_TOKEN_DAYS = 7;

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_complaint_management_system_key_2026';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_complaint_management_system_key_2026';

/**
 * Sign a short-lived access JWT for a user.
 */
function generateAccessToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.role, type: 'access' },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );
}

/**
 * Generate a cryptographically secure random refresh token string.
 */
function generateRefreshToken(user) {
  return jwt.sign(
    { id: String(user._id), jti: crypto.randomBytes(16).toString('hex'), type: 'refresh' },
    JWT_REFRESH_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRY }
  );
}

/**
 * Hash a refresh token before storing in MongoDB.
 */
function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Verify an access token.
 */
function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Verify a refresh token.
 */
function verifyRefreshToken(token) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}

/**
 * Backwards compatibility aliases
 */
const generateToken = generateAccessToken;
const verifyToken = verifyAccessToken;

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
  verifyAccessToken,
  verifyRefreshToken,
  generateToken,
  verifyToken,
  REFRESH_TOKEN_DAYS,
  ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_EXPIRY,
};
