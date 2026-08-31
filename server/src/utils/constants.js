/**
 * Shared enums. Kept in one place so models, controllers, the state machine
 * and the seed script can never drift apart.
 */

const ROLES = {
  USER: 'user',
  ADMIN: 'admin',
  STAFF: 'staff',
};

const STATUS = {
  PENDING: 'pending',
  ASSIGNED: 'assigned',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
  REJECTED: 'rejected',
};

const PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
};

/** Departments a staff member can belong to. */
const DEPARTMENTS = [
  'electrical',
  'network',
  'plumbing',
  'hvac',
  'carpentry',
  'housekeeping',
  'it',
  'general',
];

/** Human-readable labels, reused by the seed script and API error messages. */
const STATUS_LABELS = {
  [STATUS.PENDING]: 'Pending',
  [STATUS.ASSIGNED]: 'Assigned',
  [STATUS.IN_PROGRESS]: 'In Progress',
  [STATUS.RESOLVED]: 'Resolved',
  [STATUS.CLOSED]: 'Closed',
  [STATUS.REJECTED]: 'Rejected',
};

module.exports = {
  ROLES,
  STATUS,
  PRIORITY,
  DEPARTMENTS,
  STATUS_LABELS,
  ROLE_VALUES: Object.values(ROLES),
  STATUS_VALUES: Object.values(STATUS),
  PRIORITY_VALUES: Object.values(PRIORITY),
};
