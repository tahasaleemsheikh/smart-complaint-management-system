const Complaint = require('../models/Complaint');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ROLES, STATUS } = require('../utils/constants');
const { canTransition } = require('../utils/transitions');
const { notifyUser, emitComplaintUpdate } = require('../utils/notify');
const { logAudit, getClientIp } = require('../utils/auditLog');

/**
 * PUT /api/complaints/bulk/assign
 * Bulk assign multiple complaints to a staff member.
 * Admin only.
 */
const bulkAssign = asyncHandler(async (req, res) => {
  const { complaintIds, staffId } = req.body;

  if (!Array.isArray(complaintIds) || complaintIds.length === 0) {
    throw ApiError.badRequest('Please provide at least one complaint ID');
  }

  if (!staffId) {
    throw ApiError.badRequest('Staff member ID is required');
  }

  if (complaintIds.length > 100) {
    throw ApiError.badRequest('Cannot assign more than 100 complaints at once');
  }

  // Verify the staff member exists and has staff role
  const staff = await User.findById(staffId);
  if (!staff || ![ROLES.STAFF, ROLES.ADMIN].includes(staff.role)) {
    throw ApiError.notFound('Staff member not found');
  }

  // Update all complaints
  const updated = await Complaint.updateMany(
    { _id: { $in: complaintIds } },
    {
      assignedTo: staffId,
      $push: {
        timeline: {
          status: STATUS.ASSIGNED,
          changedBy: req.user._id,
          remark: `Bulk assigned to ${staff.name}`,
          at: new Date(),
        },
      },
    }
  );

  if (updated.matchedCount === 0) {
    throw ApiError.notFound('No valid complaints found');
  }

  // Also move pending complaints to assigned status
  await Complaint.updateMany(
    { _id: { $in: complaintIds }, status: STATUS.PENDING },
    { status: STATUS.ASSIGNED }
  );

  // Fetch updated complaints to emit and notify
  const complaints = await Complaint.find({ _id: { $in: complaintIds } })
    .populate('category', 'name slug icon department')
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email');

  // Emit updates
  complaints.forEach((complaint) => {
    emitComplaintUpdate(complaint);
  });

  // Notify staff member
  await notifyUser({
    user: staffId,
    message: `You have been assigned ${updated.modifiedCount} complaint(s)`,
    type: 'assigned',
  });

  // Notify reporters
  const reporters = new Set(complaints.map((c) => String(c.createdBy?._id || c.createdBy)));
  for (const reporterId of reporters) {
    await notifyUser({
      user: reporterId,
      message: `Your complaint(s) have been assigned to ${staff.name}`,
      type: 'assigned',
    });
  }

  logAudit({
    actor: req.user._id,
    action: 'bulk_assign',
    resourceType: 'Complaint',
    resourceId: complaints[0]?._id || req.user._id,
    changes: {
      count: updated.modifiedCount,
      complaintIds,
      assignedTo: staffId,
      staffName: staff.name,
    },
    ipAddress: getClientIp(req),
  });

  res.json({
    success: true,
    data: {
      matched: updated.matchedCount,
      modified: updated.modifiedCount,
      failed: 0,
      complaints,
    },
  });
});

/**
 * PUT /api/complaints/bulk/status
 * Bulk update status on multiple complaints.
 * Staff and admins only (subject to state machine validation).
 */
const bulkUpdateStatus = asyncHandler(async (req, res) => {
  const { complaintIds, newStatus, remark } = req.body;

  if (!Array.isArray(complaintIds) || complaintIds.length === 0) {
    throw ApiError.badRequest('Please provide at least one complaint ID');
  }

  if (!newStatus || !Object.values(STATUS).includes(newStatus)) {
    throw ApiError.badRequest('Invalid status');
  }

  if (complaintIds.length > 100) {
    throw ApiError.badRequest('Cannot update more than 100 complaints at once');
  }

  // Fetch all complaints
  const complaints = await Complaint.find({ _id: { $in: complaintIds } })
    .populate('category', 'name')
    .populate('createdBy', 'name email')
    .populate('assignedTo', 'name email');

  if (complaints.length === 0) {
    throw ApiError.notFound('No valid complaints found');
  }

  const updated = [];
  const errors = [];

  for (const complaint of complaints) {
    // Check if transition is legal
    const check = canTransition(complaint.status, newStatus, req.user.role);
    if (!check.ok) {
      errors.push({
        complaintId: complaint._id,
        ticketNo: complaint.ticketNo,
        reason: check.reason,
      });
      continue;
    }

    const oldStatus = complaint.status;

    // Update complaint
    complaint.status = newStatus;

    // Update timeline
    complaint.timeline.push({
      status: newStatus,
      changedBy: req.user._id,
      remark: remark || `Bulk update: ${newStatus}`,
      at: new Date(),
    });

    // Update resolved/closed at timestamps
    if (newStatus === STATUS.RESOLVED && !complaint.resolvedAt) {
      complaint.resolvedAt = new Date();
    } else if (newStatus === STATUS.CLOSED && !complaint.closedAt) {
      complaint.closedAt = new Date();
    }

    await complaint.save();

    // Emit update
    emitComplaintUpdate(complaint);

    // Notify parties
    const message = `Complaint #${complaint.ticketNo} status changed to ${newStatus.replace('_', ' ')}`;
    if (complaint.assignedTo) {
      await notifyUser({
        user: complaint.assignedTo._id || complaint.assignedTo,
        complaint: complaint._id,
        message,
        type: 'status',
      });
    }

    if (complaint.createdBy) {
      await notifyUser({
        user: complaint.createdBy._id || complaint.createdBy,
        complaint: complaint._id,
        message,
        type: 'status',
      });
    }

    updated.push({
      _id: complaint._id,
      ticketNo: complaint.ticketNo,
      oldStatus,
      newStatus,
    });
  }

  logAudit({
    actor: req.user._id,
    action: 'bulk_status_update',
    resourceType: 'Complaint',
    resourceId: complaints[0]?._id || req.user._id,
    changes: {
      updatedCount: updated.length,
      failedCount: errors.length,
      newStatus,
      remark,
    },
    ipAddress: getClientIp(req),
  });

  res.json({
    success: true,
    data: {
      modified: updated.length,
      failed: errors.length,
      operations: updated,
      errors: errors.length > 0 ? errors : undefined,
    },
  });
});

/**
 * PUT /api/complaints/bulk/priority
 * Bulk update priority on multiple complaints.
 * Admin only.
 */
const bulkUpdatePriority = asyncHandler(async (req, res) => {
  const { complaintIds, priority } = req.body;

  if (!Array.isArray(complaintIds) || complaintIds.length === 0) {
    throw ApiError.badRequest('Please provide at least one complaint ID');
  }

  if (!priority || !['low', 'medium', 'high', 'urgent'].includes(priority)) {
    throw ApiError.badRequest('Invalid priority');
  }

  if (complaintIds.length > 100) {
    throw ApiError.badRequest('Cannot update more than 100 complaints at once');
  }

  const updated = await Complaint.updateMany(
    { _id: { $in: complaintIds } },
    { priority }
  );

  if (updated.matchedCount === 0) {
    throw ApiError.notFound('No valid complaints found');
  }

  // Fetch updated complaints for emission
  const complaints = await Complaint.find({ _id: { $in: complaintIds } });

  complaints.forEach((complaint) => {
    emitComplaintUpdate(complaint);
  });

  logAudit({
    actor: req.user._id,
    action: 'bulk_priority_update',
    resourceType: 'Complaint',
    resourceId: complaints[0]?._id || req.user._id,
    changes: {
      count: updated.modifiedCount,
      complaintIds,
      priority,
    },
    ipAddress: getClientIp(req),
  });

  res.json({
    success: true,
    data: {
      matched: updated.matchedCount,
      modified: updated.modifiedCount,
      failed: 0,
      priority,
    },
  });
});

module.exports = {
  bulkAssign,
  bulkUpdateStatus,
  bulkUpdatePriority,
};
