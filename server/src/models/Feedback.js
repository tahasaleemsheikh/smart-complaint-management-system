const mongoose = require('mongoose');

/** Rating a reporter leaves once their complaint is resolved. One per complaint. */
const feedbackSchema = new mongoose.Schema(
  {
    complaint: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Complaint',
      required: true,
      unique: true, // a complaint can only be rated once
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    /** Staff member being rated — denormalised so staff-performance queries stay cheap. */
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    rating: {
      type: Number,
      required: [true, 'Rating is required'],
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
    },
    comment: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Feedback', feedbackSchema);
