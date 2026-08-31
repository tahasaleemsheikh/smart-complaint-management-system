const Category = require('../models/Category');
const Complaint = require('../models/Complaint');

/**
 * Calculate the SLA due date for a complaint based on its category and priority.
 *
 * @param {Object} complaint - Complaint with category and priority
 * @param {Object} categoryData - Category data with slaHours
 * @returns {Date|null} Due date, or null if no SLA configured
 */
function calculateSlaDueDate(complaint, categoryData) {
  if (!categoryData?.slaHours) return null;

  const slaHours = categoryData.slaHours[complaint.priority];
  if (!slaHours) return null;

  const dueDate = new Date(complaint.createdAt);
  dueDate.setHours(dueDate.getHours() + slaHours);
  return dueDate;
}

/**
 * Update SLA due date and breach status for a complaint.
 * Called when a complaint is created or category is updated.
 */
async function updateComplaintSla(complaintId) {
  const complaint = await Complaint.findById(complaintId).populate('category');
  if (!complaint || !complaint.category) return;

  const dueDate = calculateSlaDueDate(complaint, complaint.category);
  complaint.slaDueAt = dueDate;

  // Breach if:  due date has passed AND complaint is not yet resolved/closed
  if (dueDate && new Date() > dueDate && !complaint.resolvedAt && !complaint.closedAt) {
    complaint.slaBreached = true;
  } else {
    complaint.slaBreached = false;
  }

  await complaint.save();
  return complaint;
}

/**
 * Batch update SLA breach status for all open complaints.
 * Run this periodically (e.g., via cron) to detect breaches.
 */
async function updateAllOpenSlas() {
  const openComplaints = await Complaint.find({
    resolvedAt: null,
    closedAt: null,
    slaDueAt: { $exists: true, $lt: new Date() },
  });

  const updates = openComplaints.map((c) => ({
    updateOne: {
      filter: { _id: c._id },
      update: { $set: { slaBreached: true } },
    },
  }));

  if (updates.length > 0) {
    await Complaint.bulkWrite(updates);
  }

  return updates.length;
}

/**
 * Get SLA statistics for admin analytics.
 * Returns: total, breached, onTrack, warning (25% remaining)
 */
async function getSlaStats(filter = {}) {
  const [stats] = await Complaint.aggregate([
    { $match: { ...filter, resolvedAt: null, closedAt: null } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        breached: {
          $sum: { $cond: ['$slaBreached', 1, 0] },
        },
        // Approximate warning count: has slaDueAt and not breached
        warning: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$slaBreached', false] },
                  { $ne: ['$slaDueAt', null] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        total: 1,
        breached: 1,
        onTrack: {
          $subtract: [
            { $subtract: ['$total', '$breached'] },
            '$warning',
          ],
        },
        warning: 1,
      },
    },
  ]);

  return stats || { total: 0, breached: 0, warning: 0, onTrack: 0 };
}

module.exports = {
  calculateSlaDueDate,
  updateComplaintSla,
  updateAllOpenSlas,
  getSlaStats,
};
