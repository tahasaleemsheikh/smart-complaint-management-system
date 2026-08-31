const nodemailer = require('nodemailer');

let transporter = null;

/**
 * Initialize the email transporter once.
 * Supports Gmail, SendGrid, or any SMTP server via environment variables.
 */
function initEmailService() {
  if (transporter) return transporter;

  const { EMAIL_SERVICE, EMAIL_USER, EMAIL_PASSWORD, EMAIL_HOST, EMAIL_PORT } = process.env;

  if (EMAIL_SERVICE === 'gmail') {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASSWORD,
      },
    });
  } else if (EMAIL_SERVICE === 'sendgrid') {
    transporter = nodemailer.createTransport({
      host: 'smtp.sendgrid.net',
      port: 587,
      auth: {
        user: 'apikey',
        pass: EMAIL_PASSWORD,
      },
    });
  } else if (EMAIL_HOST) {
    transporter = nodemailer.createTransport({
      host: EMAIL_HOST,
      port: parseInt(EMAIL_PORT || 587, 10),
      secure: EMAIL_PORT === '465',
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASSWORD,
      },
    });
  } else {
    // Fallback: console.log emails in development
    transporter = {
      sendMail: async (mailOptions) => {
        console.log('📧 [Email] Not configured. Would send:', mailOptions);
        return { messageId: 'fake-id' };
      },
    };
  }

  return transporter;
}

/**
 * Email templates for different complaint events.
 */
const TEMPLATES = {
  /** New complaint created - sent to admins */
  new_complaint: (complaint, adminName) => ({
    subject: `🔔 New Complaint #${complaint.ticketNo}: ${complaint.title}`,
    html: `
      <h2>New Complaint Submitted</h2>
      <p>Hi ${adminName},</p>
      <p>A new complaint has been submitted and needs your attention:</p>
      <div style="background: #f5f5f5; padding: 15px; border-left: 4px solid #007bff; margin: 15px 0;">
        <p><strong>#${complaint.ticketNo}</strong> - ${complaint.title}</p>
        <p><strong>Location:</strong> ${complaint.location}</p>
        <p><strong>Category:</strong> ${complaint.category}</p>
        <p><strong>Priority:</strong> ${complaint.priority}</p>
        <p><strong>Reported by:</strong> ${complaint.createdByName} (${complaint.createdByEmail})</p>
        <p><strong>Description:</strong></p>
        <p>${complaint.description}</p>
      </div>
      <p>
        <a href="${process.env.CLIENT_URL}/complaints/${complaint._id}" style="background: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; display: inline-block;">
          View Complaint
        </a>
      </p>
      <p>System: Complaint Management</p>
    `,
  }),

  /** Complaint assigned - sent to staff */
  assigned_to_staff: (complaint, staffName) => ({
    subject: `📋 Assigned: ${complaint.title} (Complaint #${complaint.ticketNo})`,
    html: `
      <h2>New Task Assigned</h2>
      <p>Hi ${staffName},</p>
      <p>A new complaint has been assigned to you:</p>
      <div style="background: #f5f5f5; padding: 15px; border-left: 4px solid #28a745; margin: 15px 0;">
        <p><strong>#${complaint.ticketNo}</strong> - ${complaint.title}</p>
        <p><strong>Location:</strong> ${complaint.location}</p>
        <p><strong>Priority:</strong> ${complaint.priority}</p>
        <p><strong>Reported by:</strong> ${complaint.createdByName} (${complaint.createdByEmail})</p>
        <p><strong>Contact:</strong> ${complaint.createdByPhone || 'Not provided'}</p>
        <p><strong>Room/Area:</strong> ${complaint.createdByRoom || 'Not specified'}</p>
        <p><strong>Description:</strong></p>
        <p>${complaint.description}</p>
      </div>
      <p>
        <a href="${process.env.CLIENT_URL}/complaints/${complaint._id}" style="background: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; display: inline-block;">
          View & Accept Task
        </a>
      </p>
      <p>System: Complaint Management</p>
    `,
  }),

  /** Complaint status updated - sent to reporter */
  status_update_to_reporter: (complaint, statusLabel, staffName) => ({
    subject: `✅ Your complaint #${complaint.ticketNo} is now: ${statusLabel}`,
    html: `
      <h2>Complaint Update</h2>
      <p>Hi ${complaint.createdByName},</p>
      <p>Your complaint has been updated:</p>
      <div style="background: #f5f5f5; padding: 15px; border-left: 4px solid #17a2b8; margin: 15px 0;">
        <p><strong>Complaint #${complaint.ticketNo}</strong> - ${complaint.title}</p>
        <p><strong>New Status:</strong> <span style="font-weight: bold; color: #17a2b8;">${statusLabel}</span></p>
        <p><strong>Location:</strong> ${complaint.location}</p>
        ${staffName ? `<p><strong>Assigned to:</strong> ${staffName}</p>` : ''}
      </div>
      <p>
        <a href="${process.env.CLIENT_URL}/complaints/${complaint._id}" style="background: #17a2b8; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; display: inline-block;">
          View Full Details
        </a>
      </p>
      <p>System: Complaint Management</p>
    `,
  }),

  /** Complaint resolved - sent to reporter asking for feedback */
  complaint_resolved: (complaint, staffName) => ({
    subject: `🎉 Your complaint #${complaint.ticketNo} has been resolved!`,
    html: `
      <h2>Complaint Resolved</h2>
      <p>Hi ${complaint.createdByName},</p>
      <p>Good news! Your complaint has been resolved by our team:</p>
      <div style="background: #f5f5f5; padding: 15px; border-left: 4px solid #28a745; margin: 15px 0;">
        <p><strong>Complaint #${complaint.ticketNo}</strong> - ${complaint.title}</p>
        <p><strong>Resolved by:</strong> ${staffName}</p>
        <p><strong>Resolution Time:</strong> ${complaint.resolutionHours} hours</p>
      </div>
      <p>Please visit the complaint to confirm resolution and rate your experience:</p>
      <p>
        <a href="${process.env.CLIENT_URL}/complaints/${complaint._id}" style="background: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px; display: inline-block;">
          Confirm & Rate
        </a>
      </p>
      <p>System: Complaint Management</p>
    `,
  }),

  /** Complaint closed - sent to reporter */
  complaint_closed: (complaint) => ({
    subject: `✔️ Complaint #${complaint.ticketNo} closed`,
    html: `
      <h2>Complaint Closed</h2>
      <p>Hi ${complaint.createdByName},</p>
      <p>Your complaint has been closed:</p>
      <div style="background: #f5f5f5; padding: 15px; border-left: 4px solid #6c757d; margin: 15px 0;">
        <p><strong>Complaint #${complaint.ticketNo}</strong> - ${complaint.title}</p>
        <p><strong>Status:</strong> Closed</p>
      </div>
      <p>Thank you for using our service. If you have any questions, please contact support.</p>
      <p>System: Complaint Management</p>
    `,
  }),
};

/**
 * Send an email.
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} html - Email HTML content
 */
async function sendEmail(to, subject, html) {
  if (!to) {
    console.warn('📧 [Email] No recipient provided, skipping');
    return null;
  }

  try {
    initEmailService();
    const result = await transporter.sendMail({
      from: process.env.EMAIL_FROM || EMAIL_USER || 'noreply@complaints.local',
      to,
      subject,
      html,
    });

    if (process.env.NODE_ENV !== 'production') {
      console.log(`📧 [Email] Sent to ${to}: ${subject}`);
    }

    return result;
  } catch (error) {
    console.error(`❌ [Email] Failed to send to ${to}:`, error.message);
    // Don't throw — email failure shouldn't crash the app
    return null;
  }
}

/**
 * Send templated email for complaint events.
 */
async function sendComplaintEmail(type, options) {
  const template = TEMPLATES[type];
  if (!template) {
    console.warn(`📧 [Email] Unknown template: ${type}`);
    return null;
  }

  const { to, complaint, userEmail, userName, staffName } = options;
  const emailContent = template(complaint, userName || staffName);

  return sendEmail(to || userEmail, emailContent.subject, emailContent.html);
}

module.exports = {
  initEmailService,
  sendEmail,
  sendComplaintEmail,
};
