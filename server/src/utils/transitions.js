const { STATUS, ROLES } = require('./constants');

/**
 * The complaint lifecycle, as an explicit state machine.
 *
 *   pending ──▶ assigned ──▶ in_progress ──▶ resolved ──▶ closed
 *      │            │                            │
 *      └▶ rejected  └▶ pending (unassign)        └▶ in_progress (reopen)
 *
 * Keeping the legal moves in one table — rather than scattering `if (status
 * === ...)` checks through the controllers — is what stops a complaint from
 * jumping straight from `pending` to `closed` and skipping the actual work.
 */
const TRANSITIONS = [
  { from: STATUS.PENDING, to: STATUS.ASSIGNED, roles: [ROLES.ADMIN] },
  { from: STATUS.PENDING, to: STATUS.REJECTED, roles: [ROLES.ADMIN] },

  { from: STATUS.ASSIGNED, to: STATUS.IN_PROGRESS, roles: [ROLES.STAFF, ROLES.ADMIN] },
  { from: STATUS.ASSIGNED, to: STATUS.PENDING, roles: [ROLES.ADMIN] },

  { from: STATUS.IN_PROGRESS, to: STATUS.RESOLVED, roles: [ROLES.STAFF, ROLES.ADMIN] },

  // Only the reporter confirms a fix — or sends it back if it is not actually fixed.
  { from: STATUS.RESOLVED, to: STATUS.CLOSED, roles: [ROLES.USER, ROLES.ADMIN] },
  { from: STATUS.RESOLVED, to: STATUS.IN_PROGRESS, roles: [ROLES.USER, ROLES.ADMIN] },
];

/** Statuses that mean the complaint is finished. */
const TERMINAL_STATUSES = [STATUS.CLOSED, STATUS.REJECTED];

/**
 * Check whether a status change is allowed.
 * @returns {{ok: boolean, reason?: string}}
 */
function canTransition(from, to, role) {
  if (from === to) {
    return { ok: false, reason: `Complaint is already "${from}"` };
  }

  const rule = TRANSITIONS.find((t) => t.from === from && t.to === to);
  if (!rule) {
    return { ok: false, reason: `A complaint cannot move from "${from}" to "${to}"` };
  }

  if (!rule.roles.includes(role)) {
    return {
      ok: false,
      reason: `A ${role} is not allowed to move a complaint from "${from}" to "${to}"`,
    };
  }

  return { ok: true };
}

/**
 * Every status this role may move the complaint to right now.
 * The client uses this to render only the buttons that will actually work.
 */
function nextStatuses(from, role) {
  return TRANSITIONS.filter((t) => t.from === from && t.roles.includes(role)).map((t) => t.to);
}

function isTerminal(status) {
  return TERMINAL_STATUSES.includes(status);
}

module.exports = { canTransition, nextStatuses, isTerminal, TRANSITIONS, TERMINAL_STATUSES };
