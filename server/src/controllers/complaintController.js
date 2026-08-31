const fs = require('fs');
const path = require('path');

const Complaint = require('../models/Complaint');
const Category = require('../models/Category');
const User = require('../models/User');
const Feedback = require('../models/Feedback');

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ROLES, STATUS } = require('../utils/constants');
const { canTransition, nextStatuses } = require('../utils/transitions');
const { notifyUser, notifyAdmins, emitComplaintUpdate } = require('../utils/notify');
const { scopeFor, canView, escapeRegex } = require('../utils/scope');
const { publicUrl, removeUpload, UPLOAD_DIR } = require('../middleware/upload');
const { calculateSlaDueDate } = require('../utils/sla');
const { logAudit, getClientIp } = require('../utils/auditLog');

/** Everything the detail and list views need, in one populate spec. */
const POPULATE = [
  { path: 'category', select: 'name slug icon department' },
  { path: 'createdBy', select: 'name email room phone role' },
  { path: 'assignedTo', select: 'name email department role' },
  { path: 'timeline.changedBy', select: 'name role' },
];

const SORTABLE = [
  'createdAt', '-createdAt',
  'updatedAt', '-updatedAt',
  'ticketNo', '-ticketNo',
  'status', '-status',
  'priority', '-priority',
];

/**
 * POST /api/complaints
 * multipart/form-data — text fields plus an optional `image`.
 */
const createComplaint = asyncHandler(async (req, res) => {
  try {
    const { title, description, category, location, priority } = req.body;

    if (!title || !description || !category || !location) {
      throw ApiError.badRequest('Title, description, category and location are all required');
    }

    const cat = await Category.findById(category);
    if (!cat || !cat.isActive) {
      throw ApiError.badRequest('Please choose a valid category');
    }

    const complaint = await Complaint.create({
      title,
      description,
      category: cat._id,
      location,
      priority: priority || cat.defaultPriority,
      imageUrl: publicUrl(req.file),
      createdBy: req.user._id,
      status: STATUS.PENDING,
      slaDueAt: calculateSlaDueDate({ priority: priority || cat.defaultPriority, createdAt: new Date() }, cat),
      timeline: [
        {
          status: STATUS.PENDING,
          changedBy: req.user._id,
          remark: 'Complaint submitted',
          at: new Date(),
        },
      ],
    });

    await complaint.populate(POPULATE);

    await notifyAdmins({
      complaint: complaint._id,
      message: `New ${cat.name} complaint #${complaint.ticketNo} at ${complaint.location}`,
      type: 'new_complaint',
      emailTemplate: 'new_complaint',
      emailData: {
        complaint: {
          ...complaint.toObject(),
          category: cat.name,
          createdByName: req.user.name,
          createdByEmail: req.user.email,
          createdByPhone: req.user.phone,
          createdByRoom: req.user.room,
        },
      },
    });

    logAudit({
      actor: req.user._id,
      action: 'complaint_created',
      resourceType: 'Complaint',
      resourceId: complaint._id,
      changes: { after: { ticketNo: complaint.ticketNo, title: complaint.title, category: cat.name } },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ success: true, data: complaint });
  } catch (err) {
    // Never leave an orphaned image on disk when the complaint itself failed.
    removeUpload(req.file);
    throw err;
  }
});

/**
 * GET /api/complaints
 * Role-scoped list with filters, search and pagination.
 */
const getComplaints = asyncHandler(async (req, res) => {
  const { status, category, priority, assignedTo, q } = req.query;

  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const sort = SORTABLE.includes(req.query.sort) ? req.query.sort : '-createdAt';

  // The role scope goes on first and is never overwritten by query params.
  const filter = { ...scopeFor(req.user) };

  if (status) filter.status = { $in: String(status).split(',') };
  if (priority) filter.priority = { $in: String(priority).split(',') };
  if (category) filter.category = category;

  // Only an admin may narrow by staff member — for staff the scope already did.
  if (assignedTo && req.user.role === ROLES.ADMIN) {
    filter.assignedTo = assignedTo === 'unassigned' ? null : assignedTo;
  }

  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    const or = [{ title: rx }, { description: rx }, { location: rx }];
    if (/^\d+$/.test(q)) or.push({ ticketNo: Number(q) });
    filter.$and = [...(filter.$and || []), { $or: or }];
  }

  const [items, total] = await Promise.all([
    Complaint.find(filter)
      .populate(POPULATE)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Complaint.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

/** GET /api/complaints/:id */
const getComplaint = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id).populate(POPULATE);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  if (!canView(complaint, req.user)) {
    throw ApiError.forbidden('You do not have access to this complaint');
  }

  const feedback = await Feedback.findOne({ complaint: complaint._id }).populate(
    'user',
    'name'
  );

  res.json({
    success: true,
    data: {
      ...complaint.toJSON(),
      feedback,
      // Lets the client render only the buttons that will actually work.
      allowedTransitions: nextStatuses(complaint.status, req.user.role),
    },
  });
});

/**
 * PUT /api/complaints/:id
 * The reporter may correct their own complaint, but only while nobody has
 * started work on it. Admins can edit at any point.
 */
const updateComplaint = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  const isOwner = String(complaint.createdBy) === String(req.user._id);
  const isAdmin = req.user.role === ROLES.ADMIN;

  if (!isOwner && !isAdmin) {
    throw ApiError.forbidden('You can only edit your own complaints');
  }
  if (!isAdmin && complaint.status !== STATUS.PENDING) {
    throw ApiError.badRequest(
      'A complaint can only be edited while it is still pending'
    );
  }

  const { title, description, priority, location, category } = req.body;

  if (category) {
    const cat = await Category.findById(category);
    if (!cat || !cat.isActive) throw ApiError.badRequest('Please choose a valid category');
    complaint.category = cat._id;
  }
  if (title !== undefined) complaint.title = title;
  if (description !== undefined) complaint.description = description;
  if (location !== undefined) complaint.location = location;
  if (priority !== undefined) complaint.priority = priority;

  await complaint.save();
  await complaint.populate(POPULATE);

  emitComplaintUpdate(complaint);
  res.json({ success: true, data: complaint });
});

/**
 * PUT /api/complaints/:id/assign   (admin only)
 * Handles both a first assignment and a later reassignment.
 */
const assignComplaint = asyncHandler(async (req, res) => {
  const { staffId, remark } = req.body;

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  const staff = await User.findById(staffId);
  if (!staff || staff.role !== ROLES.STAFF) {
    throw ApiError.badRequest('Please choose a valid staff member');
  }
  if (!staff.isActive) {
    throw ApiError.badRequest('That staff member’s account is deactivated');
  }

  const previousStaff = complaint.assignedTo ? String(complaint.assignedTo) : null;

  // Reassigning work that is already under way keeps its current status;
  // a first assignment moves pending → assigned through the state machine.
  const isReassignment = [STATUS.ASSIGNED, STATUS.IN_PROGRESS].includes(complaint.status);

  if (isReassignment) {
    if (previousStaff === String(staff._id)) {
      throw ApiError.badRequest(`Complaint is already assigned to ${staff.name}`);
    }
  } else {
    const check = canTransition(complaint.status, STATUS.ASSIGNED, req.user.role);
    if (!check.ok) throw ApiError.badRequest(check.reason);
    complaint.status = STATUS.ASSIGNED;
  }

  complaint.assignedTo = staff._id;
  complaint.timeline.push({
    status: complaint.status,
    changedBy: req.user._id,
    remark: remark || `${isReassignment ? 'Reassigned' : 'Assigned'} to ${staff.name}`,
    at: new Date(),
  });

  await complaint.save();
  await complaint.populate(POPULATE);

  await Promise.all([
    notifyUser({
      user: staff._id,
      complaint: complaint._id,
      message: `Complaint #${complaint.ticketNo} (${complaint.title}) was assigned to you`,
      type: 'assigned',
      emailTemplate: 'assigned_to_staff',
      emailData: {
        complaint: {
          ...complaint.toObject(),
          createdByName: complaint.createdBy?.name,
          createdByEmail: complaint.createdBy?.email,
          createdByPhone: complaint.createdBy?.phone,
          createdByRoom: complaint.createdBy?.room,
        },
        staffName: staff.name,
      },
    }),
    notifyUser({
      user: complaint.createdBy._id || complaint.createdBy,
      complaint: complaint._id,
      message: `Your complaint #${complaint.ticketNo} has been assigned to ${staff.name}`,
      type: 'assigned',
      emailTemplate: 'status_update_to_reporter',
      emailData: {
        complaint: complaint.toObject(),
        staffName: staff.name,
      },
    }),
    // Let the previous assignee know it left their queue.
    previousStaff && previousStaff !== String(staff._id)
      ? notifyUser({
          user: previousStaff,
          complaint: complaint._id,
          message: `Complaint #${complaint.ticketNo} was reassigned to ${staff.name}`,
          type: 'info',
        })
      : null,
  ]);

  emitComplaintUpdate(complaint);

  logAudit({
    actor: req.user._id,
    action: 'complaint_assigned',
    resourceType: 'Complaint',
    resourceId: complaint._id,
    changes: {
      before: { assignedTo: previousStaff },
      after: { assignedTo: staff._id, staffName: staff.name, status: complaint.status },
    },
    ipAddress: getClientIp(req),
  });

  res.json({ success: true, data: complaint });
});

/**
 * PUT /api/complaints/:id/status
 * Every status change funnels through here and through canTransition().
 */
const updateStatus = asyncHandler(async (req, res) => {
  const { status, remark } = req.body;
  if (!status) throw ApiError.badRequest('A target status is required');

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  // Staff may only touch their own queue; users only their own complaints.
  if (req.user.role === ROLES.STAFF && String(complaint.assignedTo) !== String(req.user._id)) {
    throw ApiError.forbidden('This complaint is not assigned to you');
  }
  if (req.user.role === ROLES.USER && String(complaint.createdBy) !== String(req.user._id)) {
    throw ApiError.forbidden('You can only update your own complaints');
  }

  const check = canTransition(complaint.status, status, req.user.role);
  if (!check.ok) throw ApiError.badRequest(check.reason);

  const previousStatus = complaint.status;
  const wasReopened = complaint.status === STATUS.RESOLVED && status === STATUS.IN_PROGRESS;

  complaint.status = status;
  if (status === STATUS.RESOLVED) complaint.resolvedAt = new Date();
  if (status === STATUS.CLOSED) complaint.closedAt = new Date();
  if (wasReopened) complaint.resolvedAt = null;

  complaint.timeline.push({
    status,
    changedBy: req.user._id,
    remark: remark || undefined,
    at: new Date(),
  });

  await complaint.save();
  await complaint.populate(POPULATE);

  // Tell the other side of the conversation what happened.
  const reporterId = String(complaint.createdBy._id || complaint.createdBy);
  const staffId = complaint.assignedTo
    ? String(complaint.assignedTo._id || complaint.assignedTo)
    : null;

  const notifications = [];

  if (String(req.user._id) !== reporterId) {
    const statusLabel = status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    notifications.push(
      notifyUser({
        user: reporterId,
        complaint: complaint._id,
        message:
          status === STATUS.RESOLVED
            ? `Complaint #${complaint.ticketNo} has been marked resolved — please confirm`
            : `Complaint #${complaint.ticketNo} is now ${status.replace('_', ' ')}`,
        type: status === STATUS.RESOLVED ? 'resolved' : 'status',
        emailTemplate: status === STATUS.RESOLVED ? 'complaint_resolved' : 'status_update_to_reporter',
        emailData: {
          complaint: complaint.toObject(),
          statusLabel,
          staffName: complaint.assignedTo?.name,
        },
      })
    );
  }

  if (staffId && String(req.user._id) !== staffId) {
    notifications.push(
      notifyUser({
        user: staffId,
        complaint: complaint._id,
        message: wasReopened
          ? `Complaint #${complaint.ticketNo} was reopened — it is back in your queue`
          : `Complaint #${complaint.ticketNo} is now ${status.replace('_', ' ')}`,
        type: status === STATUS.CLOSED ? 'closed' : 'status',
      })
    );
  }

  await Promise.all(notifications);

  emitComplaintUpdate(complaint);

  logAudit({
    actor: req.user._id,
    action: 'complaint_status_changed',
    resourceType: 'Complaint',
    resourceId: complaint._id,
    changes: {
      before: { status: previousStatus },
      after: { status, remark: remark || null },
    },
    ipAddress: getClientIp(req),
  });

  res.json({ success: true, data: complaint });
});

/** DELETE /api/complaints/:id   (admin only) */
const deleteComplaint = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) throw ApiError.notFound('Complaint not found');

  // Remove the attached image too, so deleting does not leak disk space.
  if (complaint.imageUrl) {
    const file = path.join(UPLOAD_DIR, path.basename(complaint.imageUrl));
    fs.promises.unlink(file).catch(() => {});
  }

  await Promise.all([
    complaint.deleteOne(),
    Feedback.deleteOne({ complaint: complaint._id }),
  ]);

  logAudit({
    actor: req.user._id,
    action: 'complaint_deleted',
    resourceType: 'Complaint',
    resourceId: complaint._id,
    changes: { before: { ticketNo: complaint.ticketNo, title: complaint.title } },
    ipAddress: getClientIp(req),
  });

  res.json({ success: true, message: `Complaint #${complaint.ticketNo} deleted` });
});

module.exports = {
  createComplaint,
  getComplaints,
  getComplaint,
  updateComplaint,
  assignComplaint,
  updateStatus,
  deleteComplaint,
};
