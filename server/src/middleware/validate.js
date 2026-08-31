const { z } = require('zod');
const ApiError = require('../utils/ApiError');
const { PRIORITY_VALUES, STATUS_VALUES, DEPARTMENTS } = require('../utils/constants');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const zObjectId = z.string().regex(objectIdRegex, 'Invalid ID format');

/**
 * Generic Express middleware to validate request payload against a Zod schema.
 */
function validateRequest({ body, query, params }) {
  return (req, res, next) => {
    try {
      if (body) {
        req.body = body.parse(req.body);
      }
      if (query) {
        req.query = query.parse(req.query);
      }
      if (params) {
        req.params = params.parse(req.params);
      }
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        const errorMessages = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`);
        return next(ApiError.badRequest(`Validation failed: ${errorMessages.join(', ')}`));
      }
      next(err);
    }
  };
}

// ------------------- Schemas -------------------

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(80, 'Name cannot exceed 80 characters'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional(),
  room: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const createComplaintSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(120, 'Title cannot exceed 120 characters'),
  category: zObjectId,
  location: z.string().min(2, 'Location is required').max(120),
  description: z.string().max(2000).optional().default(''),
  priority: z.enum(PRIORITY_VALUES).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(STATUS_VALUES),
  remark: z.string().max(500).optional(),
});

const assignSchema = z.object({
  staffId: zObjectId.nullable().optional(),
});

const bulkAssignSchema = z.object({
  complaintIds: z.array(zObjectId).min(1, 'At least one complaint ID is required'),
  assignedTo: zObjectId,
});

const bulkStatusSchema = z.object({
  complaintIds: z.array(zObjectId).min(1, 'At least one complaint ID is required'),
  status: z.enum(STATUS_VALUES),
  remark: z.string().max(500).optional(),
});

const bulkPrioritySchema = z.object({
  complaintIds: z.array(zObjectId).min(1, 'At least one complaint ID is required'),
  priority: z.enum(PRIORITY_VALUES),
});

const categorySchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters').max(60),
  description: z.string().max(300).optional(),
  defaultPriority: z.enum(PRIORITY_VALUES).optional(),
  icon: z.string().max(10).optional(),
  department: z.enum(DEPARTMENTS).optional(),
  slaHours: z
    .object({
      low: z.number().positive().optional(),
      medium: z.number().positive().optional(),
      high: z.number().positive().optional(),
      urgent: z.number().positive().optional(),
    })
    .optional(),
});

const commentSchema = z.object({
  body: z.string().min(1, 'Comment text is required').max(1000),
  isInternal: z.boolean().optional().default(false),
});

const feedbackSchema = z.object({
  complaint: zObjectId,
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
});

module.exports = {
  validateRequest,
  registerSchema,
  loginSchema,
  createComplaintSchema,
  updateStatusSchema,
  assignSchema,
  bulkAssignSchema,
  bulkStatusSchema,
  bulkPrioritySchema,
  categorySchema,
  commentSchema,
  feedbackSchema,
  zObjectId,
};
