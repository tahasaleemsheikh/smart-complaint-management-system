const mongoose = require('mongoose');

/**
 * Atomic sequence generator.
 *
 * Ticket numbers must never collide, so they come from a single-document
 * `$inc` rather than from `Complaint.countDocuments()` — a count would hand
 * the same number to two people submitting at the same moment.
 */
const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
});

/** Returns the next number in the named sequence, creating it if needed. */
counterSchema.statics.next = async function next(name) {
  const doc = await this.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return doc.seq;
};

module.exports = mongoose.model('Counter', counterSchema);
