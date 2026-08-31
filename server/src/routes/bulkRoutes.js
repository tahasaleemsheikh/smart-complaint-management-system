const express = require('express');
const { bulkAssign, bulkUpdateStatus, bulkUpdatePriority } = require('../controllers/bulkOperationsController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');
const { apiLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// All bulk operations require authentication
router.use(protect);
router.use(apiLimiter);

// Bulk assign — admin only
router.put('/assign', requireRole(ROLES.ADMIN), bulkAssign);

// Bulk update status — staff and admin
router.put('/status', (req, res, next) => {
  if (![ROLES.STAFF, ROLES.ADMIN].includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  next();
}, bulkUpdateStatus);

// Bulk update priority — admin only
router.put('/priority', requireRole(ROLES.ADMIN), bulkUpdatePriority);

module.exports = router;
