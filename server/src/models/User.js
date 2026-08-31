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
  },
  { timestamps: true }
);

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
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
