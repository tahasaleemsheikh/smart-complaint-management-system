const Complaint = require('../models/Complaint');
const { notifyAdmins, notifyUser, emitComplaintUpdate } = require('./notify');
const { logAudit } = require('./auditLog');
const { STATUS } = require('./constants');

let workerTimer = null;

/**
 * Check and process SLA breaches for all active complaints.
 */
async function checkSlaBreaches() {
  try {
    const now = new Date();
    // Find all complaints past their SLA due date that are not yet marked breached
    const breachedComplaints = await Complaint.find({
      slaDueAt: { $ne: null, $lt: now },
      slaBreached: { $ne: true },
      status: { $in: [STATUS.PENDING, STATUS.ASSIGNED, STATUS.IN_PROGRESS] },
      resolvedAt: null,
      closedAt: null,
    })
      .populate('category', 'name icon department')
      .populate('assignedTo', 'name email role')
      .populate('createdBy', 'name email room phone');

    if (breachedComplaints.length === 0) return 0;

    for (const complaint of breachedComplaints) {
      complaint.slaBreached = true;
      await complaint.save();

      // Emit real-time update
      emitComplaintUpdate(complaint);

      const message = `🚨 SLA Breached: Complaint #${complaint.ticketNo} (${complaint.title}) has exceeded its target resolution time.`;

      // Notify assigned staff
      if (complaint.assignedTo) {
        await notifyUser({
          user: complaint.assignedTo._id || complaint.assignedTo,
          complaint: complaint._id,
          message,
          type: 'warning',
          emailTemplate: 'status_update_to_staff',
          emailData: {
            ticketNo: complaint.ticketNo,
            title: complaint.title,
            status: 'SLA Overdue',
            remark: 'Resolution target exceeded SLA threshold',
          },
        }).catch(() => {});
      }

      // Notify admins
      await notifyAdmins({
        complaint: complaint._id,
        message,
        type: 'warning',
        emailTemplate: 'new_complaint',
        emailData: {
          complaint: {
            ...complaint.toObject(),
            title: `[SLA BREACH] ${complaint.title}`,
          },
        },
      }).catch(() => {});

      // Record audit log
      logAudit({
        actor: complaint.assignedTo?._id || complaint.createdBy?._id || complaint._id,
        action: 'complaint_updated',
        resourceType: 'Complaint',
        resourceId: complaint._id,
        changes: {
          before: { slaBreached: false },
          after: { slaBreached: true, reason: 'sla_target_exceeded' },
        },
      });
    }

    console.log(`⏱️ SLA Worker: processed ${breachedComplaints.length} overdue complaint(s)`);
    return breachedComplaints.length;
  } catch (err) {
    console.error('SLA Worker error:', err.message);
    return 0;
  }
}

/**
 * Start background SLA monitoring worker.
 *
 * @param {number} intervalMs - interval in milliseconds (default: 5 minutes)
 */
function startSlaWorker(intervalMs = 5 * 60 * 1000) {
  if (workerTimer) clearInterval(workerTimer);

  // Run initial check on startup
  checkSlaBreaches();

  // Run on periodic interval
  workerTimer = setInterval(checkSlaBreaches, intervalMs);
  console.log(`⏱️ SLA Worker started (runs every ${Math.round(intervalMs / 1000)}s)`);

  return workerTimer;
}

function stopSlaWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}

module.exports = {
  checkSlaBreaches,
  startSlaWorker,
  stopSlaWorker,
};
