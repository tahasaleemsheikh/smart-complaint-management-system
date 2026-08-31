const express = require('express');
const { bulkAssign, bulkUpdateStatus, bulkUpdatePriority } = require('../controllers/bulkOperationsController');
const { protect } = require('../middleware/auth');
const { requirePermission } = require('../middleware/permissions');
const {
  validateRequest,
  bulkAssignSchema,
  bulkStatusSchema,
  bulkPrioritySchema,
} = require('../middleware/validate');
const { apiLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// All bulk operations require authentication
router.use(protect);
router.use(apiLimiter);

// Bulk assign — admin only
router.put(
  '/assign',
  requirePermission('complaints:bulk'),
  validateRequest({ body: bulkAssignSchema }),
  bulkAssign
);

// Bulk update status — staff and admin
router.put(
  '/status',
  requirePermission('complaints:update_status'),
  validateRequest({ body: bulkStatusSchema }),
  bulkUpdateStatus
);

// Bulk update priority — admin only
router.put(
  '/priority',
  requirePermission('complaints:bulk'),
  validateRequest({ body: bulkPrioritySchema }),
  bulkUpdatePriority
);

module.exports = router;
