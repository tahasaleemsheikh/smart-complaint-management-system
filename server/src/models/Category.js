const mongoose = require('mongoose');
const { PRIORITY_VALUES, PRIORITY } = require('../utils/constants');

/** Complaint categories (Electricity, Internet, Plumbing, ...). Seeded, admin-editable. */
const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      unique: true,
    },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true },
    /** Pre-selected priority when a user picks this category. */
    defaultPriority: { type: String, enum: PRIORITY_VALUES, default: PRIORITY.MEDIUM },
    /** Emoji shown in the UI. */
    icon: { type: String, default: '🛠️' },
    /** Staff department this category normally routes to. */
    department: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    /** SLA targets (in hours) for each priority level. null = no SLA. */
    slaHours: {
      low: { type: Number, default: 48 },
      medium: { type: Number, default: 24 },
      high: { type: Number, default: 8 },
      urgent: { type: Number, default: 2 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
