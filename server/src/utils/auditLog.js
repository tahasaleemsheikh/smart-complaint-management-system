const AuditLog = require('../models/AuditLog');

/**
 * Audit logging utility.
 * Call logAudit() after any data modification to record the change.
 */

async function logAudit({
  actor,
  action,
  resourceType,
  resourceId,
  changes = {},
  ipAddress,
  userAgent,
  status = 'success',
  error = null,
}) {
  try {
    await AuditLog.create({
      actor,
      action,
      resourceType,
      resourceId,
      changes,
      ipAddress,
      userAgent,
      status,
      error,
    });
  } catch (err) {
    // Silently fail — don't let audit log failures break the app
    console.error('Failed to create audit log:', err.message);
  }
}

/**
 * Extract IP address from request.
 */
function getClientIp(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

module.exports = { logAudit, getClientIp };
