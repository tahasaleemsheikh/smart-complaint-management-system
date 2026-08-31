const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLE_VALUES, ROLES, DEPARTMENTS } = require('../utils/constants');

/**
 * A single collection holds users, staff and admins, separated by `role`.
 *
 * Staff log in through exactly the same path as ordinary users, so splitting
 * them into their own collection would mean duplicating password hashing,
 * token issuing and login logic for no benefit.
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // never returned unless explicitly asked for
    },
    role: {
      type: String,
      enum: ROLE_VALUES,
      default: ROLES.USER,
    },
    /** Only meaningful for staff — decides which complaints they are a fit for. */
    department: {
      type: String,
      enum: DEPARTMENTS,
    },
    phone: { type: String, trim: true },
    /** Default location suggested when this user files a complaint (e.g. "Room 204"). */
    room: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    /** Whether this user receives email notifications (opt-out). */
    emailNotificationsEnabled: { type: Boolean, default: true },
    /** Failed login attempt counter for brute-force protection */
    failedLoginAttempts: { type: Number, default: 0 },
    /** Timestamp until which the account is locked */
    lockUntil: { type: Date },
    /** Active refresh tokens for multi-device sessions with rotation */
    refreshTokens: [
      {
        tokenHash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
        createdAt: { type: Date, default: Date.now },
        userAgent: { type: String },
        ipAddress: { type: String },
      },
    ],
  },
  { timestamps: true }
);

/** Maximum failed attempts before temporary lockout */
userSchema.statics.MAX_FAILED_ATTEMPTS = 5;
/** Lock duration in milliseconds (15 minutes) */
userSchema.statics.LOCK_TIME = 15 * 60 * 1000;

/** Hash the password whenever it is set or changed. */
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

/** Compare a plaintext attempt against the stored hash. */
userSchema.methods.matchPassword = function matchPassword(entered) {
  return bcrypt.compare(entered, this.password);
};

/** Check whether this account is currently locked out */
userSchema.methods.isLocked = function isLocked() {
  return Boolean(this.lockUntil && this.lockUntil > Date.now());
};

/** Increment failed login counter and lock if threshold exceeded */
userSchema.methods.incLoginAttempts = async function incLoginAttempts() {
  // If a previous lock has expired, restart counter at 1
  if (this.lockUntil && this.lockUntil < Date.now()) {
    this.failedLoginAttempts = 1;
    this.lockUntil = undefined;
    return this.save();
  }

  this.failedLoginAttempts = (this.failedLoginAttempts || 0) + 1;
  if (this.failedLoginAttempts >= userSchema.statics.MAX_FAILED_ATTEMPTS) {
    this.lockUntil = new Date(Date.now() + userSchema.statics.LOCK_TIME);
  }
  return this.save();
};

/** Reset login attempt counter on successful authentication */
userSchema.methods.resetLoginAttempts = async function resetLoginAttempts() {
  if (this.failedLoginAttempts > 0 || this.lockUntil) {
    this.failedLoginAttempts = 0;
    this.lockUntil = undefined;
    return this.save();
  }
};

/** Shape sent to the client — never includes the hash. */
userSchema.methods.toPublic = function toPublic() {
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    department: this.department,
    phone: this.phone,
    room: this.room,
    isActive: this.isActive,
    emailNotificationsEnabled: this.emailNotificationsEnabled,
    isLocked: this.isLocked(),
    lockUntil: this.lockUntil,
    failedLoginAttempts: this.failedLoginAttempts,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
