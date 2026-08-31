const mongoose = require('mongoose');
const Counter = require('./Counter');
const { STATUS_VALUES, PRIORITY_VALUES, STATUS, PRIORITY } = require('../utils/constants');

/**
 * One entry per status change. Embedded rather than kept in its own
 * collection: it is always read together with the complaint, it needs no
 * join, and it gives a complete audit trail of who changed what and when.
 */
const timelineEntrySchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUS_VALUES, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    remark: { type: String, trim: true, maxlength: 500 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    /** Human-readable ticket number, e.g. 1024. Assigned automatically. */
    ticketNo: { type: Number, unique: true, index: true },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters'],
    },
    priority: { type: String, enum: PRIORITY_VALUES, default: PRIORITY.MEDIUM },
    /** Public path of the uploaded photo, e.g. /uploads/complaint-123.jpg */
    imageUrl: { type: String, default: null },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    status: { type: String, enum: STATUS_VALUES, default: STATUS.PENDING, index: true },
    timeline: { type: [timelineEntrySchema], default: [] },

    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },

    /** SLA target date (calculated from category SLA + priority + created time). */
    slaDueAt: { type: Date, default: null },
    /** True if SLA has been breached (past due and not resolved). */
    slaBreached: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound indexes matching the three list queries the API actually runs.
complaintSchema.index({ createdBy: 1, createdAt: -1 });
complaintSchema.index({ assignedTo: 1, status: 1 });
complaintSchema.index({ status: 1, priority: 1, createdAt: -1 });

/** Hours from submission to resolution, or null while still open. */
complaintSchema.virtual('resolutionHours').get(function resolutionHours() {
  if (!this.resolvedAt || !this.createdAt) return null;
  return Math.round(((this.resolvedAt - this.createdAt) / 36e5) * 10) / 10;
});

/** Time remaining before SLA is breached, in hours. Negative = breached. */
complaintSchema.virtual('slaHoursRemaining').get(function slaHoursRemaining() {
  if (!this.slaDueAt || this.resolvedAt || this.closedAt) return null;
  const ms = this.slaDueAt - new Date();
  return Math.round((ms / 36e5) * 10) / 10;
});

/** Is the SLA currently in a warning state (< 25% time remaining)? */
complaintSchema.virtual('slaWarning').get(function slaWarning() {
  if (!this.slaDueAt || this.resolvedAt || this.closedAt) return false;
  const total = this.slaDueAt - this.createdAt;
  const remaining = this.slaDueAt - new Date();
  return remaining > 0 && remaining < total * 0.25;
});

/** Assign a ticket number before the first save. */
complaintSchema.pre('validate', async function assignTicketNo(next) {
  if (this.isNew && !this.ticketNo) {
    try {
      this.ticketNo = await Counter.next('complaint');
    } catch (err) {
      return next(err);
    }
  }
  next();
});

module.exports = mongoose.model('Complaint', complaintSchema);
