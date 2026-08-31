const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { notFound, errorHandler } = require('./middleware/error');
const { apiLimiter, authLimiter } = require('./middleware/rateLimiter');

const app = express();

// Production Security Headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }, // Ensure uploaded complaint images render cleanly in React UI
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false, // Disabled in dev for local Vite integration
  })
);

// Strict CORS Configuration
const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS policy: Origin not allowed'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Structured Request Logger
app.use(
  morgan(
    process.env.NODE_ENV === 'production'
      ? ':remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" - :response-time ms'
      : 'dev'
  )
);

// Uploaded complaint photos are served straight off disk.
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'FixIt Enterprise Complaint & Maintenance API is running',
    security: {
      helmet: true,
      rateLimit: true,
      tokenRotation: true,
      accountLockout: true,
    },
    time: new Date(),
  });
});

app.use('/api/auth', authLimiter, require('./routes/authRoutes'));
app.use('/api/complaints/bulk', apiLimiter, require('./routes/bulkRoutes'));
app.use('/api/complaints', apiLimiter, require('./routes/complaintRoutes'));
app.use('/api/users', apiLimiter, require('./routes/userRoutes'));
app.use('/api/categories', apiLimiter, require('./routes/categoryRoutes'));
app.use('/api/notifications', apiLimiter, require('./routes/notificationRoutes'));
app.use('/api/feedback', apiLimiter, require('./routes/feedbackRoutes'));
app.use('/api/analytics', apiLimiter, require('./routes/analyticsRoutes'));
app.use('/api/export', apiLimiter, require('./routes/exportRoutes'));
app.use('/api/audit-logs', apiLimiter, require('./routes/auditLogRoutes'));

// Must stay last — anything unmatched above becomes a 404, and every thrown
// error funnels into the single JSON error handler.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
