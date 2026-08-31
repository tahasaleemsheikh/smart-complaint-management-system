const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: [
        'complaint_created',
        'complaint_updated',
        'complaint_assigned',
        'complaint_status_changed',
        'complaint_deleted',
        'user_created',
        'user_updated',
        'user_deleted',
        'category_created',
        'category_updated',
        'category_deleted',
        'bulk_assign',
        'bulk_status_update',
        'bulk_priority_update',
      ],
      required: true,
    },
    resourceType: {
      type: String,
      enum: ['Complaint', 'User', 'Category'],
      required: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    changes: {
      before: mongoose.Schema.Types.Mixed,
      after: mongoose.Schema.Types.Mixed,
    },
    ipAddress: String,
    userAgent: String,
    status: {
      type: String,
      enum: ['success', 'failure'],
      default: 'success',
    },
    error: String, // Error message if status is 'failure'
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

// Compound index for efficient queries
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
