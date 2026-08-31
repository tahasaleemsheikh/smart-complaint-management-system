const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/** GET /api/notifications — the caller's own notifications, newest first. */
const getNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
  const onlyUnread = req.query.unread === 'true';

  const filter = { user: req.user._id };
  if (onlyUnread) filter.isRead = false;

  const [items, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('complaint', 'ticketNo title status')
      .sort('-createdAt')
      .limit(limit),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);

  res.json({ success: true, data: items, meta: { unreadCount } });
});

/** PUT /api/notifications/:id/read */
const markRead = asyncHandler(async (req, res) => {
  // Scoped by user so one person cannot mark another's notifications read.
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { isRead: true },
    { new: true }
  );

  if (!notification) throw ApiError.notFound('Notification not found');
  res.json({ success: true, data: notification });
});

/** PUT /api/notifications/read-all */
const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { user: req.user._id, isRead: false },
    { isRead: true }
  );
  res.json({ success: true, message: `${result.modifiedCount} notification(s) marked read` });
});

/** DELETE /api/notifications/:id */
const deleteNotification = asyncHandler(async (req, res) => {
  const result = await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
  if (result.deletedCount === 0) throw ApiError.notFound('Notification not found');
  res.json({ success: true, message: 'Notification deleted' });
});

module.exports = { getNotifications, markRead, markAllRead, deleteNotification };
