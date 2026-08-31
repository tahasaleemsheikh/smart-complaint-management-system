const mongoose = require('mongoose');

/**
 * Comments on complaints. Staff and reporters can communicate about issues.
 * Threaded by complaint, ordered by time, with author/timestamp for audit trail.
 */
const commentSchema = new mongoose.Schema(
  {
    complaint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true,
      index: true,
    },
    /** The person who wrote the comment. */
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    /** The text content of the comment. */
    text: {
      type: String,
      required: [true, 'Comment text is required'],
      trim: true,
      maxlength: [2000, 'Comment cannot exceed 2000 characters'],
    },
    /** True if this is an internal note (staff only, not shown to reporter). */
    isInternal: { type: Boolean, default: false },
    /** Which role can see this comment: 'all' = both staff and reporter, 'internal' = staff only. */
    visibility: {
      type: String,
      enum: ['all', 'internal'],
      default: 'all',
    },
  },
  { timestamps: true }
);

// Index for efficient querying by complaint
commentSchema.index({ complaint: 1, createdAt: 1 });

module.exports = mongoose.model('Comment', commentSchema);
