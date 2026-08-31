/**
 * Display metadata for the server enums. The server owns the values
 * (server/src/utils/constants.js); this file owns how they look.
 *
 * Status colours come from the reserved status palette and always ship with a
 * text label, so colour is never the only cue. They are deliberately NOT used
 * as chart series colours.
 */

export const STATUS = {
  PENDING: 'pending',
  ASSIGNED: 'assigned',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
  REJECTED: 'rejected',
};

export const STATUS_META = {
  pending: { label: 'Pending', tone: 'warning', hint: 'Waiting for an admin to assign it' },
  assigned: { label: 'Assigned', tone: 'info', hint: 'Assigned, not started yet' },
  in_progress: { label: 'In progress', tone: 'info', hint: 'Staff is working on it' },
  resolved: { label: 'Resolved', tone: 'good', hint: 'Fixed — waiting for the reporter to confirm' },
  closed: { label: 'Closed', tone: 'neutral', hint: 'Confirmed by the reporter' },
  rejected: { label: 'Rejected', tone: 'critical', hint: 'Declined by an admin' },
};

export const STATUS_ORDER = [
  'pending',
  'assigned',
  'in_progress',
  'resolved',
  'closed',
  'rejected',
];

export const PRIORITY = { LOW: 'low', MEDIUM: 'medium', HIGH: 'high', URGENT: 'urgent' };

/** Ordered low → urgent, which is what makes the ordinal colour ramp legitimate. */
export const PRIORITY_ORDER = ['low', 'medium', 'high', 'urgent'];

export const PRIORITY_META = {
  low: { label: 'Low', ordinal: 1, hint: 'Annoying, can wait' },
  medium: { label: 'Medium', ordinal: 2, hint: 'Should be looked at this week' },
  high: { label: 'High', ordinal: 3, hint: 'Disrupting daily use' },
  urgent: { label: 'Urgent', ordinal: 4, hint: 'Unsafe or unusable right now' },
};

export const DEPARTMENTS = [
  'electrical',
  'network',
  'plumbing',
  'hvac',
  'carpentry',
  'housekeeping',
  'it',
  'general',
];

export const DEPARTMENT_LABELS = {
  electrical: 'Electrical',
  network: 'Network',
  plumbing: 'Plumbing',
  hvac: 'HVAC / Cooling',
  carpentry: 'Carpentry',
  housekeeping: 'Housekeeping',
  it: 'IT',
  general: 'General',
};

export const ROLE_LABELS = { user: 'Resident', staff: 'Staff', admin: 'Admin' };

export const statusLabel = (s) => STATUS_META[s]?.label ?? s;
export const priorityLabel = (p) => PRIORITY_META[p]?.label ?? p;
export const departmentLabel = (d) => DEPARTMENT_LABELS[d] ?? d;

/** Statuses that still need somebody to act. Drives the "open" counts. */
export const isOpen = (status) => !['closed', 'rejected'].includes(status);
