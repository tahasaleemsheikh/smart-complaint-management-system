const Notification = require('../models/Notification');
const User = require('../models/User');
const { emitToUser, emitToAdmins } = require('./socket');
const { sendComplaintEmail } = require('./email');
const { ROLES } = require('./constants');

/**
 * Notify one user: persist the row, push it over socket, and send email if enabled.
 *
 * Both halves matter — persisting means the bell still shows the item after a
 * refresh, emitting means it appears without one, and email ensures they see it
 * even if they're offline.
 */
async function notifyUser({ user, complaint, message, type = 'info', emailTemplate = null, emailData = {} }) {
  if (!user) return null;

  const notification = await Notification.create({ user, complaint, message, type });
  await notification.populate('complaint', 'ticketNo title status');

  emitToUser(user, 'notification', notification.toJSON());

  // Send email if template is provided and user has notifications enabled
  if (emailTemplate && user.email && user.emailNotificationsEnabled !== false) {
    sendComplaintEmail(emailTemplate, {
      to: user.email,
      complaint: emailData.complaint || complaint,
      userEmail: user.email,
      userName: user.name,
      staffName: emailData.staffName,
    }).catch(console.error);
  }

  return notification;
}

/** Notify every active admin (used when a new complaint arrives). */
async function notifyAdmins({ complaint, message, type = 'info', exclude = null, emailTemplate = null, emailData = {} }) {
  const admins = await User.find({ role: ROLES.ADMIN, isActive: true })
    .select('_id name email emailNotificationsEnabled')
    .lean();

  const targets = admins.filter((a) => String(a._id) !== String(exclude));
  if (targets.length === 0) return [];

  const rows = await Notification.insertMany(
    targets.map((a) => ({ user: a._id, complaint, message, type }))
  );

  // One broadcast to the admin room rather than a per-socket emit.
  emitToAdmins('notification', {
    complaint,
    message,
    type,
    isRead: false,
    createdAt: new Date(),
  });

  // Send emails to all admins who have notifications enabled
  if (emailTemplate) {
    targets.forEach((admin) => {
      if (admin.email && admin.emailNotificationsEnabled !== false) {
        sendComplaintEmail(emailTemplate, {
          to: admin.email,
          complaint: emailData.complaint || complaint,
          userEmail: admin.email,
          userName: admin.name,
          staffName: emailData.staffName,
        }).catch(console.error);
      }
    });
  }

  return rows;
}

/**
 * Tell everyone watching a complaint that it changed, so open detail pages
 * update themselves without a refresh.
 */
function emitComplaintUpdate(complaint) {
  const payload = {
    _id: complaint._id,
    ticketNo: complaint.ticketNo,
    status: complaint.status,
    assignedTo: complaint.assignedTo,
    updatedAt: complaint.updatedAt,
  };

  emitToUser(complaint.createdBy, 'complaint:updated', payload);
  if (complaint.assignedTo) emitToUser(complaint.assignedTo, 'complaint:updated', payload);
  emitToAdmins('complaint:updated', payload);
}

module.exports = { notifyUser, notifyAdmins, emitComplaintUpdate };
