const Feedback = require('../models/Feedback');
const Complaint = require('../models/Complaint');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ROLES, STATUS } = require('../utils/constants');
const { notifyUser } = require('../utils/notify');

/**
 * POST /api/feedback
 * Only the reporter rates a complaint, and only once it has actually been
 * worked on. Rating your own unresolved complaint would make the staff
 * performance numbers meaningless.
 */
const createFeedback = asyncHandler(async (req, res) => {
  const { complaint: complaintId, rating, comment } = req.body;

  if (!complaintId || rating === undefined) {
    throw ApiError.badRequest('A complaint id and a rating are required');
  }

  const numeric = Number(rating);
  if (!Number.isFinite(numeric) || numeric < 1 || numeric > 5) {
    throw ApiError.badRequest('Rating must be a number between 1 and 5');
  }

  const complaint = await Complaint.findById(complaintId);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  if (String(complaint.createdBy) !== String(req.user._id)) {
    throw ApiError.forbidden('Only the person who reported a complaint can rate it');
  }
  if (![STATUS.RESOLVED, STATUS.CLOSED].includes(complaint.status)) {
    throw ApiError.badRequest('You can only rate a complaint once it has been resolved');
  }

  const existing = await Feedback.findOne({ complaint: complaint._id });
  if (existing) throw new ApiError(409, 'You have already rated this complaint');

  const feedback = await Feedback.create({
    complaint: complaint._id,
    user: req.user._id,
    staff: complaint.assignedTo || null,
    rating: numeric,
    comment,
  });

  if (complaint.assignedTo) {
    await notifyUser({
      user: complaint.assignedTo,
      complaint: complaint._id,
      message: `Complaint #${complaint.ticketNo} was rated ${numeric}/5`,
      type: 'info',
    });
  }

  res.status(201).json({ success: true, data: feedback });
});

/** GET /api/feedback   (admin) — all ratings, newest first. */
const getAllFeedback = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));

  const items = await Feedback.find()
    .populate('complaint', 'ticketNo title')
    .populate('user', 'name')
    .populate('staff', 'name department')
    .sort('-createdAt')
    .limit(limit);

  const [stats] = await Feedback.aggregate([
    { $group: { _id: null, avgRating: { $avg: '$rating' }, total: { $sum: 1 } } },
  ]);

  res.json({
    success: true,
    data: items,
    meta: {
      total: stats ? stats.total : 0,
      avgRating: stats ? Math.round(stats.avgRating * 10) / 10 : null,
    },
  });
});

/** GET /api/feedback/:complaintId — the rating on one complaint, if any. */
const getFeedbackForComplaint = asyncHandler(async (req, res) => {
  const feedback = await Feedback.findOne({ complaint: req.params.complaintId })
    .populate('user', 'name')
    .populate('staff', 'name');

  if (!feedback) throw ApiError.notFound('No feedback on this complaint yet');

  const isOwner = String(feedback.user._id) === String(req.user._id);
  if (!isOwner && req.user.role === ROLES.USER) {
    throw ApiError.forbidden('You do not have access to this feedback');
  }

  res.json({ success: true, data: feedback });
});

module.exports = { createFeedback, getAllFeedback, getFeedbackForComplaint };
