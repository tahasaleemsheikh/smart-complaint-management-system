const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');

/**
 * Permission Definitions mapped to Roles
 */
const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    'complaints:create',
    'complaints:view_all',
    'complaints:assign',
    'complaints:update_status',
    'complaints:delete',
    'complaints:bulk',
    'categories:manage',
    'users:manage',
    'users:unlock',
    'audit:view',
    'analytics:view',
    'security:view',
    'security:manage',
  ],
  [ROLES.STAFF]: [
    'complaints:update_status',
    'analytics:view',
  ],
  [ROLES.USER]: [
    'complaints:create',
    'complaints:update_status',
  ],
};

/**
 * Check if a role possesses a given permission
 */
function hasPermission(role, permission) {
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes(permission);
}

/**
 * Express middleware requiring a specific permission
 */
function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Not authenticated'));
    }

    if (!hasPermission(req.user.role, permission)) {
      return next(
        ApiError.forbidden(`Access denied: Missing '${permission}' permission.`)
      );
    }

    next();
  };
}

module.exports = {
  ROLE_PERMISSIONS,
  hasPermission,
  requirePermission,
};
