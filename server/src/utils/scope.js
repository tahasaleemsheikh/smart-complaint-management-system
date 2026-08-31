const { ROLES } = require('./constants');

/**
 * The MongoDB filter that limits a user to the complaints they may see.
 *
 * This is the single most important authorization rule in the project: the
 * scope is derived from `req.user.role` on the server, never from a filter
 * the client sends. Without it, any student could read every complaint in the
 * building by editing a query string.
 */
function scopeFor(user) {
  if (user.role === ROLES.ADMIN) return {};
  if (user.role === ROLES.STAFF) return { assignedTo: user._id };
  return { createdBy: user._id };
}

/** Whether this user may open one specific complaint. */
function canView(complaint, user) {
  if (user.role === ROLES.ADMIN) return true;

  const idOf = (v) => String(v && v._id ? v._id : v);

  if (user.role === ROLES.STAFF) return idOf(complaint.assignedTo) === String(user._id);
  return idOf(complaint.createdBy) === String(user._id);
}

/** Escape user input before putting it inside a RegExp. */
function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { scopeFor, canView, escapeRegex };
