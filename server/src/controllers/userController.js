const User = require('../models/User');
const Complaint = require('../models/Complaint');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { ROLES, ROLE_VALUES, STATUS, DEPARTMENTS } = require('../utils/constants');
const { escapeRegex } = require('../utils/scope');
const { logAudit, getClientIp } = require('../utils/auditLog');

/** GET /api/users   (admin) — list with role filter, search and pagination. */
const getUsers = asyncHandler(async (req, res) => {
  const { role, q, isActive } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));

  const filter = {};
  if (role) filter.role = { $in: String(role).split(',') };
  if (isActive === 'true' || isActive === 'false') filter.isActive = isActive === 'true';
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { room: rx }];
  }

  const [items, total] = await Promise.all([
    User.find(filter).sort('-createdAt').skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items.map((u) => u.toPublic()),
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

/**
 * GET /api/users/staff   (admin)
 * Staff list for the assignment dropdown, each with their current open
 * workload so an admin can avoid piling work onto one person.
 */
const getStaffOptions = asyncHandler(async (req, res) => {
  const staff = await User.find({ role: ROLES.STAFF, isActive: true }).sort('name').lean();

  const workload = await Complaint.aggregate([
    { $match: { status: { $in: [STATUS.ASSIGNED, STATUS.IN_PROGRESS] } } },
    { $group: { _id: '$assignedTo', open: { $sum: 1 } } },
  ]);
  const openBy = new Map(workload.map((w) => [String(w._id), w.open]));

  res.json({
    success: true,
    data: staff.map((s) => ({
      _id: s._id,
      name: s.name,
      email: s.email,
      department: s.department,
      openCount: openBy.get(String(s._id)) || 0,
    })),
  });
});

/**
 * POST /api/users   (admin)
 * The only way staff and admin accounts get created — public registration
 * always produces a plain user.
 */
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, department, phone, room } = req.body;

  if (!name || !email || !password) {
    throw ApiError.badRequest('Name, email and password are all required');
  }
  if (role && !ROLE_VALUES.includes(role)) {
    throw ApiError.badRequest(`Role must be one of: ${ROLE_VALUES.join(', ')}`);
  }
  if (role === ROLES.STAFF && department && !DEPARTMENTS.includes(department)) {
    throw ApiError.badRequest(`Department must be one of: ${DEPARTMENTS.join(', ')}`);
  }

  const exists = await User.findOne({ email: String(email).toLowerCase() });
  if (exists) throw new ApiError(409, 'An account with that email already exists');

  const user = await User.create({
    name,
    email,
    password,
    role: role || ROLES.USER,
    department: role === ROLES.STAFF ? department : undefined,
    phone,
    room,
  });

  logAudit({
    actor: req.user._id,
    action: 'user_created',
    resourceType: 'User',
    resourceId: user._id,
    changes: { after: { name: user.name, email: user.email, role: user.role, department: user.department } },
    ipAddress: getClientIp(req),
  });

  res.status(201).json({ success: true, data: user.toPublic() });
});

/** PUT /api/users/:id   (admin) — change role, department or active state. */
const updateUser = asyncHandler(async (req, res) => {
  const { name, role, department, phone, room, isActive } = req.body;

  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  const isSelf = String(user._id) === String(req.user._id);

  // An admin must not be able to lock themselves out mid-session.
  if (isSelf && role && role !== ROLES.ADMIN) {
    throw ApiError.badRequest('You cannot change your own role');
  }
  if (isSelf && isActive === false) {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }

  // Never leave the system with no way in.
  if (user.role === ROLES.ADMIN && (role === ROLES.USER || role === ROLES.STAFF || isActive === false)) {
    const activeAdmins = await User.countDocuments({ role: ROLES.ADMIN, isActive: true });
    if (activeAdmins <= 1) {
      throw ApiError.badRequest('This is the last active admin — promote someone else first');
    }
  }

  const before = { name: user.name, role: user.role, department: user.department, isActive: user.isActive };

  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (room !== undefined) user.room = room;
  if (isActive !== undefined) user.isActive = isActive;

  if (role !== undefined) {
    if (!ROLE_VALUES.includes(role)) {
      throw ApiError.badRequest(`Role must be one of: ${ROLE_VALUES.join(', ')}`);
    }
    user.role = role;
    // Department only means something for staff.
    if (role !== ROLES.STAFF) user.department = undefined;
  }
  if (department !== undefined && user.role === ROLES.STAFF) {
    if (!DEPARTMENTS.includes(department)) {
      throw ApiError.badRequest(`Department must be one of: ${DEPARTMENTS.join(', ')}`);
    }
    user.department = department;
  }

  await user.save();

  logAudit({
    actor: req.user._id,
    action: 'user_updated',
    resourceType: 'User',
    resourceId: user._id,
    changes: {
      before,
      after: { name: user.name, role: user.role, department: user.department, isActive: user.isActive },
    },
    ipAddress: getClientIp(req),
  });

  res.json({ success: true, data: user.toPublic() });
});

/**
 * DELETE /api/users/:id   (admin)
 * Deactivates rather than deletes when the person still has history, so
 * existing complaints keep a valid reporter and assignee.
 */
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  if (String(user._id) === String(req.user._id)) {
    throw ApiError.badRequest('You cannot delete your own account');
  }
  if (user.role === ROLES.ADMIN) {
    const activeAdmins = await User.countDocuments({ role: ROLES.ADMIN, isActive: true });
    if (activeAdmins <= 1) {
      throw ApiError.badRequest('This is the last active admin and cannot be removed');
    }
  }

  const linked = await Complaint.countDocuments({
    $or: [{ createdBy: user._id }, { assignedTo: user._id }],
  });

  if (linked > 0) {
    user.isActive = false;
    await user.save();

    logAudit({
      actor: req.user._id,
      action: 'user_updated',
      resourceType: 'User',
      resourceId: user._id,
      changes: { before: { isActive: true }, after: { isActive: false, reason: 'deactivated_with_history' } },
      ipAddress: getClientIp(req),
    });

    return res.json({
      success: true,
      message: `${user.name} has ${linked} linked complaint(s), so the account was deactivated instead of deleted`,
      data: user.toPublic(),
    });
  }

  await user.deleteOne();

  logAudit({
    actor: req.user._id,
    action: 'user_deleted',
    resourceType: 'User',
    resourceId: user._id,
    changes: { before: { name: user.name, email: user.email } },
    ipAddress: getClientIp(req),
  });

  return res.json({ success: true, message: `${user.name} was deleted` });
});

module.exports = { getUsers, getStaffOptions, createUser, updateUser, deleteUser };
