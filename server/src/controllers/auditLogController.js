const AuditLog = require('../models/AuditLog');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');

/**
 * GET /api/audit-logs
 * List audit logs (admin only).
 * Supports filtering by actor, action, resourceType, and date range.
 */
const getAuditLogs = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('Only admins can view audit logs');
  }

  const { actor, action, resourceType, startDate, endDate, limit = 50, skip = 0 } = req.query;

  const filter = {};

  if (actor) filter.actor = actor;
  if (action) filter.action = action;
  if (resourceType) filter.resourceType = resourceType;

  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  const logs = await AuditLog.find(filter)
    .populate('actor', 'name email role')
    .sort({ createdAt: -1 })
    .limit(Number(limit))
    .skip(Number(skip))
    .lean();

  const total = await AuditLog.countDocuments(filter);

  res.json({
    success: true,
    data: logs,
    meta: { total, limit: Number(limit), skip: Number(skip) },
  });
});

/**
 * GET /api/audit-logs/:id
 * Get a single audit log entry (admin only).
 */
const getAuditLog = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('Only admins can view audit logs');
  }

  const log = await AuditLog.findById(req.params.id).populate('actor', 'name email role');

  if (!log) {
    throw ApiError.notFound('Audit log not found');
  }

  res.json({ success: true, data: log });
});

/**
 * GET /api/audit-logs/resource/:resourceType/:resourceId
 * Get audit trail for a specific resource (admin only).
 */
const getResourceAuditTrail = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('Only admins can view audit logs');
  }

  const { resourceType, resourceId } = req.params;
  const { limit = 50, skip = 0 } = req.query;

  if (!['Complaint', 'User', 'Category'].includes(resourceType)) {
    throw ApiError.badRequest('Invalid resource type');
  }

  const logs = await AuditLog.find({
    resourceType,
    resourceId,
  })
    .populate('actor', 'name email role')
    .sort({ createdAt: -1 })
    .limit(Number(limit))
    .skip(Number(skip))
    .lean();

  const total = await AuditLog.countDocuments({ resourceType, resourceId });

  res.json({
    success: true,
    data: logs,
    meta: { total, limit: Number(limit), skip: Number(skip) },
  });
});

/**
 * GET /api/audit-logs/actor/:actorId
 * Get all actions by a specific actor (admin only).
 */
const getActorAuditLogs = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.ADMIN) {
    throw ApiError.forbidden('Only admins can view audit logs');
  }

  const { actorId } = req.params;
  const { limit = 50, skip = 0, days = 30 } = req.query;

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - Number(days));

  const logs = await AuditLog.find({
    actor: actorId,
    createdAt: { $gte: startDate },
  })
    .populate('actor', 'name email role')
    .sort({ createdAt: -1 })
    .limit(Number(limit))
    .skip(Number(skip))
    .lean();

  const total = await AuditLog.countDocuments({
    actor: actorId,
    createdAt: { $gte: startDate },
  });

  res.json({
    success: true,
    data: logs,
    meta: {
      total,
      limit: Number(limit),
      skip: Number(skip),
      daysQueried: Number(days),
    },
  });
});

module.exports = {
  getAuditLogs,
  getAuditLog,
  getResourceAuditTrail,
  getActorAuditLogs,
};
