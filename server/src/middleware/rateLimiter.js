const rateLimit = require('express-rate-limit');

/**
 * Rate limit configurations for different endpoint types.
 * Use these middleware on routes to prevent abuse.
 */

/**
 * General API rate limiter: most endpoints
 * 100 requests per 15 minutes per IP
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  skip: (req) => {
    // Skip rate limiting for admin requests (they need more throughput)
    return req.user && req.user.role === 'admin';
  },
});

/**
 * Strict limiter for authentication endpoints
 * 5 requests per 15 minutes per IP
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many login/register attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Don't count successful logins
});

/**
 * Complaint creation limiter: prevent spam
 * 20 requests per hour per user
 */
const createComplaintLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,
  message: 'Too many complaints created, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req) => (req.user ? String(req.user._id) : req.ip),
});

/**
 * File upload limiter: prevent storage abuse
 * 10 uploads per hour per user
 */
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Too many uploads, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req) => (req.user ? String(req.user._id) : req.ip),
});

/**
 * Export endpoint limiter: prevent data extraction abuse
 * 5 exports per hour per user
 */
const exportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Too many exports, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req) => (req.user ? String(req.user._id) : req.ip),
});

module.exports = {
  apiLimiter,
  authLimiter,
  createComplaintLimiter,
  uploadLimiter,
  exportLimiter,
};
