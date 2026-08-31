const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const { notFound, errorHandler } = require('./middleware/error');
const { apiLimiter, authLimiter } = require('./middleware/rateLimiter');

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Uploaded complaint photos are served straight off disk.
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Complaint API is running', time: new Date() });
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
