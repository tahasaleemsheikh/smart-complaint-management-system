const Complaint = require('../models/Complaint');
const Feedback = require('../models/Feedback');
const asyncHandler = require('../utils/asyncHandler');
const { scopeFor } = require('../utils/scope');
const { STATUS, PRIORITY_VALUES } = require('../utils/constants');

const MS_PER_HOUR = 36e5;
const hours = (ms) => (ms == null ? null : Math.round((ms / MS_PER_HOUR) * 10) / 10);

/** `$sum` a conditional count — used repeatedly in the summary pipeline. */
const countWhen = (expr) => ({ $sum: { $cond: [expr, 1, 0] } });

/**
 * GET /api/analytics/summary
 *
 * Role-scoped on purpose, so all three dashboards share one endpoint:
 * a user sees their own totals, staff see their queue, an admin sees everything.
 */
const getSummary = asyncHandler(async (req, res) => {
  const match = scopeFor(req.user);

  const [counts] = await Complaint.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        pending: countWhen({ $eq: ['$status', STATUS.PENDING] }),
        assigned: countWhen({ $eq: ['$status', STATUS.ASSIGNED] }),
        inProgress: countWhen({ $eq: ['$status', STATUS.IN_PROGRESS] }),
        resolved: countWhen({ $eq: ['$status', STATUS.RESOLVED] }),
        closed: countWhen({ $eq: ['$status', STATUS.CLOSED] }),
        rejected: countWhen({ $eq: ['$status', STATUS.REJECTED] }),
        highPriority: countWhen({ $in: ['$priority', ['high', 'urgent']] }),
      },
    },
    { $project: { _id: 0 } },
  ]);

  // Average, fastest and slowest time from submission to resolution.
  const [timing] = await Complaint.aggregate([
    { $match: { ...match, resolvedAt: { $ne: null } } },
    {
      $group: {
        _id: null,
        avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } },
        fastestMs: { $min: { $subtract: ['$resolvedAt', '$createdAt'] } },
        slowestMs: { $max: { $subtract: ['$resolvedAt', '$createdAt'] } },
      },
    },
  ]);

  const base = {
    total: 0,
    pending: 0,
    assigned: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
    rejected: 0,
    highPriority: 0,
  };

  const merged = { ...base, ...(counts || {}) };
  const finished = merged.resolved + merged.closed;

  res.json({
    success: true,
    data: {
      ...merged,
      open: merged.pending + merged.assigned + merged.inProgress,
      resolutionRate: merged.total ? Math.round((finished / merged.total) * 100) : 0,
      avgResolutionHours: hours(timing && timing.avgMs),
      fastestResolutionHours: hours(timing && timing.fastestMs),
      slowestResolutionHours: hours(timing && timing.slowestMs),
    },
  });
});

/** GET /api/analytics/by-category */
const getByCategory = asyncHandler(async (req, res) => {
  const match = scopeFor(req.user);

  const rows = await Complaint.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$category',
        count: { $sum: 1 },
        resolved: countWhen({ $in: ['$status', [STATUS.RESOLVED, STATUS.CLOSED]] }),
      },
    },
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'category',
      },
    },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        categoryId: '$_id',
        name: { $ifNull: ['$category.name', 'Uncategorised'] },
        icon: { $ifNull: ['$category.icon', '🛠️'] },
        count: 1,
        resolved: 1,
      },
    },
    { $sort: { count: -1 } },
  ]);

  res.json({ success: true, data: rows });
});

/** GET /api/analytics/by-priority */
const getByPriority = asyncHandler(async (req, res) => {
  const match = scopeFor(req.user);

  const rows = await Complaint.aggregate([
    { $match: match },
    { $group: { _id: '$priority', count: { $sum: 1 } } },
  ]);

  const lookup = new Map(rows.map((r) => [r._id, r.count]));

  // Always return every priority, in order, so the chart axis is stable
  // even when nothing has been filed at a given level yet.
  res.json({
    success: true,
    data: PRIORITY_VALUES.map((p) => ({ priority: p, count: lookup.get(p) || 0 })),
  });
});

/**
 * GET /api/analytics/monthly?months=6
 * Complaints created vs resolved per month.
 */
const getMonthly = asyncHandler(async (req, res) => {
  const match = scopeFor(req.user);
  const months = Math.min(24, Math.max(1, parseInt(req.query.months, 10) || 6));

  const since = new Date();
  since.setMonth(since.getMonth() - (months - 1));
  since.setDate(1);
  since.setHours(0, 0, 0, 0);

  const rows = await Complaint.aggregate([
    { $match: { ...match, createdAt: { $gte: since } } },
    {
      $group: {
        _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
        created: { $sum: 1 },
        resolved: countWhen({ $in: ['$status', [STATUS.RESOLVED, STATUS.CLOSED]] }),
      },
    },
    { $sort: { '_id.y': 1, '_id.m': 1 } },
  ]);

  const lookup = new Map(rows.map((r) => [`${r._id.y}-${r._id.m}`, r]));
  const LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Fill the gaps: a month with no complaints must still appear on the axis,
  // otherwise the line chart silently compresses time.
  const series = [];
  const cursor = new Date(since);
  for (let i = 0; i < months; i += 1) {
    const y = cursor.getFullYear();
    const m = cursor.getMonth() + 1;
    const hit = lookup.get(`${y}-${m}`);
    series.push({
      month: `${LABELS[m - 1]} ${String(y).slice(2)}`,
      created: hit ? hit.created : 0,
      resolved: hit ? hit.resolved : 0,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  res.json({ success: true, data: series });
});

/**
 * GET /api/analytics/staff-performance   (admin only)
 * Workload, throughput and average satisfaction per staff member.
 */
const getStaffPerformance = asyncHandler(async (req, res) => {
  const rows = await Complaint.aggregate([
    { $match: { assignedTo: { $ne: null } } },
    {
      $group: {
        _id: '$assignedTo',
        assigned: { $sum: 1 },
        resolved: countWhen({ $in: ['$status', [STATUS.RESOLVED, STATUS.CLOSED]] }),
        open: countWhen({ $in: ['$status', [STATUS.ASSIGNED, STATUS.IN_PROGRESS]] }),
        avgMs: {
          $avg: {
            $cond: [
              { $ne: ['$resolvedAt', null] },
              { $subtract: ['$resolvedAt', '$createdAt'] },
              null,
            ],
          },
        },
      },
    },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'staff' } },
    { $unwind: '$staff' },
    {
      $project: {
        _id: 0,
        staffId: '$_id',
        name: '$staff.name',
        department: '$staff.department',
        assigned: 1,
        resolved: 1,
        open: 1,
        avgMs: 1,
      },
    },
    { $sort: { resolved: -1 } },
  ]);

  // Average rating per staff member, merged in rather than joined — keeps the
  // pipeline above readable and costs one extra small query.
  const ratings = await Feedback.aggregate([
    { $match: { staff: { $ne: null } } },
    { $group: { _id: '$staff', avgRating: { $avg: '$rating' }, ratingCount: { $sum: 1 } } },
  ]);
  const ratingBy = new Map(ratings.map((r) => [String(r._id), r]));

  res.json({
    success: true,
    data: rows.map((r) => {
      const rating = ratingBy.get(String(r.staffId));
      return {
        staffId: r.staffId,
        name: r.name,
        department: r.department,
        assigned: r.assigned,
        resolved: r.resolved,
        open: r.open,
        avgResolutionHours: hours(r.avgMs),
        resolutionRate: r.assigned ? Math.round((r.resolved / r.assigned) * 100) : 0,
        avgRating: rating ? Math.round(rating.avgRating * 10) / 10 : null,
        ratingCount: rating ? rating.ratingCount : 0,
      };
    }),
  });
});

/**
 * GET /api/analytics/sla
 * SLA compliance metrics: breached, warning, on-track complaints.
 */
const getSlaStats = asyncHandler(async (req, res) => {
  const match = scopeFor(req.user);
  const openMatch = { ...match, resolvedAt: null, closedAt: null };

  const [stats] = await Complaint.aggregate([
    { $match: openMatch },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        breached: countWhen('$slaBreached'),
        warning: countWhen({
          $and: [
            { $eq: ['$slaBreached', false] },
            { $ne: ['$slaDueAt', null] },
            { $gt: ['$slaDueAt', new Date()] },
            {
              $lt: [
                '$slaDueAt',
                {
                  $dateAdd: {
                    startDate: '$createdAt',
                    unit: 'hour',
                    amount: { $divide: [{ $subtract: ['$slaDueAt', '$createdAt'] }, 36e5 * 0.25] },
                  },
                },
              ],
            },
          ],
        }),
      },
    },
    {
      $project: {
        _id: 0,
        total: 1,
        breached: 1,
        warning: 1,
        onTrack: { $subtract: [{ $subtract: ['$total', '$breached'] }, '$warning'] },
      },
    },
  ]);

  // Get SLA breakdown by category
  const byCategory = await Complaint.aggregate([
    { $match: openMatch },
    { $group: { _id: '$category', total: { $sum: 1 }, breached: countWhen('$slaBreached') } },
    { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
    { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        categoryId: '$_id',
        name: { $ifNull: ['$category.name', 'Uncategorised'] },
        total: 1,
        breached: 1,
        compliance: {
          $cond: [{ $eq: ['$total', 0] }, 100, { $multiply: [{ $divide: [{ $subtract: ['$total', '$breached'] }, '$total'] }, 100] }],
        },
      },
    },
    { $sort: { total: -1 } },
  ]);

  res.json({
    success: true,
    data: {
      ...{ total: 0, breached: 0, warning: 0, onTrack: 0, ...stats },
      byCategory,
    },
  });
});

module.exports = {
  getSummary,
  getByCategory,
  getByPriority,
  getMonthly,
  getStaffPerformance,
  getSlaStats,
};
