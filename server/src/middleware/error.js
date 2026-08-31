const multer = require('multer');

/** Unmatched route → 404 passed to the error handler below. */
function notFound(req, res, next) {
  res.status(404);
  next(new Error(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Single place that turns any thrown error into a JSON response.
 * Translates the framework-specific errors (Mongoose, multer) into messages
 * the frontend can show a user directly.
 */
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  let statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  let message = err.message || 'Something went wrong';

  // Mongoose: failed schema validation → collect every field message.
  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  }

  // Mongoose: malformed ObjectId in a route param.
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    statusCode = 400;
    message = `Invalid id: ${err.value}`;
  }

  // MongoDB: unique index violation.
  if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    message =
      field === 'email'
        ? 'An account with that email already exists'
        : `That ${field} is already taken`;
  }

  // multer: file too large / wrong field / too many files.
  if (err instanceof multer.MulterError) {
    statusCode = 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image must be smaller than 5 MB'
        : `Upload failed: ${err.message}`;
  }

  if (statusCode === 500) {
    console.error('💥', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
}

module.exports = { notFound, errorHandler };
