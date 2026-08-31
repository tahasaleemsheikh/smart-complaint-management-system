const mongoose = require('mongoose');

/** In-app notification. Persisted so it survives a refresh, then pushed over Socket.io. */
const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    complaint: { type: mongoose.Schema.Types.ObjectId, ref: 'Complaint' },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['info', 'assigned', 'status', 'resolved', 'closed', 'new_complaint'],
      default: 'info',
    },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
