const Comment = require('../models/Comment');
const Complaint = require('../models/Complaint');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');
const { emitToUser, emitToAdmins } = require('../utils/socket');
const { notifyUser } = require('../utils/notify');

/**
 * POST /api/complaints/:id/comments
 * Add a comment to a complaint (staff or reporter only, role-scoped).
 */
const createComment = asyncHandler(async (req, res) => {
  const { text, isInternal } = req.body;

  if (!text || !text.trim()) {
    throw ApiError.badRequest('Comment text is required');
  }

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  // Permission check: user must be the reporter, assigned staff, or admin
  const isReporter = String(complaint.createdBy) === String(req.user._id);
  const isStaff = String(complaint.assignedTo) === String(req.user._id);
  const isAdmin = req.user.role === ROLES.ADMIN;

  if (!isReporter && !isStaff && !isAdmin) {
    throw ApiError.forbidden('You cannot comment on this complaint');
  }

  // Only staff and admins can mark as internal
  const visibility = (isInternal && (isStaff || isAdmin)) ? 'internal' : 'all';

  const comment = await Comment.create({
    complaint: complaint._id,
    author: req.user._id,
    text: text.trim(),
    visibility,
  });

  await comment.populate('author', 'name role');

  // Emit real-time update
  emitToUser(complaint.createdBy, 'complaint:comment', { complaintId: complaint._id, comment: comment.toJSON() });
  if (complaint.assignedTo) {
    emitToUser(complaint.assignedTo, 'complaint:comment', { complaintId: complaint._id, comment: comment.toJSON() });
  }
  emitToAdmins('complaint:comment', { complaintId: complaint._id, comment: comment.toJSON() });

  // Notify the other party (if staff comments, notify reporter; if reporter comments, notify staff)
  if (isReporter && complaint.assignedTo) {
    await notifyUser({
      user: complaint.assignedTo,
      complaint: complaint._id,
      message: `${req.user.name} commented on complaint #${complaint.ticketNo}`,
      type: 'comment',
    });
  } else if ((isStaff || isAdmin) && !isReporter) {
    await notifyUser({
      user: complaint.createdBy,
      complaint: complaint._id,
      message: `${req.user.name} replied to complaint #${complaint.ticketNo}`,
      type: 'comment',
    });
  }

  res.status(201).json({ success: true, data: comment });
});

/**
 * GET /api/complaints/:id/comments
 * List comments on a complaint (filtered by visibility and user role).
 */
const getComments = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  // Permission check
  const isReporter = String(complaint.createdBy) === String(req.user._id);
  const isStaff = String(complaint.assignedTo) === String(req.user._id);
  const isAdmin = req.user.role === ROLES.ADMIN;

  if (!isReporter && !isStaff && !isAdmin) {
    throw ApiError.forbidden('You cannot view comments on this complaint');
  }

  // Reporters can only see 'all' comments, staff/admin can see everything
  const filter = { complaint: complaint._id };
  if (isReporter && !isStaff && !isAdmin) {
    filter.visibility = 'all';
  }

  const comments = await Comment.find(filter)
    .populate('author', 'name role')
    .sort('createdAt');

  res.json({ success: true, data: comments });
});

/**
 * DELETE /api/complaints/:id/comments/:commentId
 * Delete own comment or admin can delete any (soft delete by masking).
 */
const deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.commentId);
  if (!comment) throw ApiError.notFound('Comment not found');

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  const isAuthor = String(comment.author) === String(req.user._id);
  const isAdmin = req.user.role === ROLES.ADMIN;

  if (!isAuthor && !isAdmin) {
    throw ApiError.forbidden('You can only delete your own comments');
  }

  // Soft delete: replace text with [deleted]
  comment.text = '[deleted]';
  await comment.save();

  res.json({ success: true, data: comment });
});

module.exports = { createComment, getComments, deleteComment };
