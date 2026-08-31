const Category = require('../models/Category');
const Complaint = require('../models/Complaint');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { PRIORITY_VALUES } = require('../utils/constants');
const { logAudit, getClientIp } = require('../utils/auditLog');

const slugify = (name) =>
  String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** GET /api/categories — any signed-in user needs this to file a complaint. */
const getCategories = asyncHandler(async (req, res) => {
  const filter = req.query.all === 'true' ? {} : { isActive: { $ne: false } };
  const categories = await Category.find(filter).sort('name');
  res.json({ success: true, data: categories });
});

/** POST /api/categories   (admin) */
const createCategory = asyncHandler(async (req, res) => {
  const { name, description, defaultPriority, icon, department, slaHours } = req.body;

  if (!name) throw ApiError.badRequest('Category name is required');
  if (defaultPriority && !PRIORITY_VALUES.includes(defaultPriority)) {
    throw ApiError.badRequest(`Priority must be one of: ${PRIORITY_VALUES.join(', ')}`);
  }

  const category = await Category.create({
    name,
    slug: slugify(name),
    description,
    defaultPriority,
    icon,
    department,
    slaHours,
  });

  logAudit({
    actor: req.user._id,
    action: 'category_created',
    resourceType: 'Category',
    resourceId: category._id,
    changes: { after: { name: category.name, department: category.department } },
    ipAddress: getClientIp(req),
  });

  res.status(201).json({ success: true, data: category });
});

/** PUT /api/categories/:id   (admin) */
const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');

  const { name, description, defaultPriority, icon, department, isActive, slaHours } = req.body;

  if (defaultPriority && !PRIORITY_VALUES.includes(defaultPriority)) {
    throw ApiError.badRequest(`Priority must be one of: ${PRIORITY_VALUES.join(', ')}`);
  }

  const before = { name: category.name, department: category.department, isActive: category.isActive };

  if (name !== undefined) {
    category.name = name;
    category.slug = slugify(name);
  }
  if (description !== undefined) category.description = description;
  if (defaultPriority !== undefined) category.defaultPriority = defaultPriority;
  if (icon !== undefined) category.icon = icon;
  if (department !== undefined) category.department = department;
  if (isActive !== undefined) category.isActive = isActive;
  if (slaHours !== undefined) category.slaHours = slaHours;

  await category.save();

  logAudit({
    actor: req.user._id,
    action: 'category_updated',
    resourceType: 'Category',
    resourceId: category._id,
    changes: {
      before,
      after: { name: category.name, department: category.department, isActive: category.isActive },
    },
    ipAddress: getClientIp(req),
  });

  res.json({ success: true, data: category });
});

/**
 * DELETE /api/categories/:id   (admin)
 * Deactivates instead of deleting when complaints reference it, so historical
 * complaints and the category charts do not end up pointing at nothing.
 */
const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');

  const inUse = await Complaint.countDocuments({ category: category._id });

  if (inUse > 0) {
    category.isActive = false;
    await category.save();

    logAudit({
      actor: req.user._id,
      action: 'category_updated',
      resourceType: 'Category',
      resourceId: category._id,
      changes: { before: { isActive: true }, after: { isActive: false, reason: 'hidden_in_use' } },
      ipAddress: getClientIp(req),
    });

    return res.json({
      success: true,
      message: `${category.name} is used by ${inUse} complaint(s), so it was hidden instead of deleted`,
      data: category,
    });
  }

  await category.deleteOne();

  logAudit({
    actor: req.user._id,
    action: 'category_deleted',
    resourceType: 'Category',
    resourceId: category._id,
    changes: { before: { name: category.name } },
    ipAddress: getClientIp(req),
  });

  return res.json({ success: true, message: `${category.name} was deleted` });
});

module.exports = { getCategories, createCategory, updateCategory, deleteCategory };
