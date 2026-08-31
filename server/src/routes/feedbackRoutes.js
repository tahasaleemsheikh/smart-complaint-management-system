const express = require('express');
const {
  createFeedback,
  getAllFeedback,
  getFeedbackForComplaint,
} = require('../controllers/feedbackController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(protect);

router.route('/').post(createFeedback).get(requireRole(ROLES.ADMIN), getAllFeedback);
router.get('/:complaintId', getFeedbackForComplaint);

module.exports = router;
