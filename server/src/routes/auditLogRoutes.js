const express = require('express');
const {
  getAuditLogs,
  getAuditLog,
  getResourceAuditTrail,
  getActorAuditLogs,
} = require('../controllers/auditLogController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// All audit log routes require authentication and admin role
router.use(protect);
router.use(requireRole(ROLES.ADMIN));

// GET /api/audit-logs
router.get('/', getAuditLogs);

// GET /api/audit-logs/resource/:resourceType/:resourceId
router.get('/resource/:resourceType/:resourceId', getResourceAuditTrail);

// GET /api/audit-logs/actor/:actorId
router.get('/actor/:actorId', getActorAuditLogs);

// GET /api/audit-logs/:id
router.get('/:id', getAuditLog);

module.exports = router;
