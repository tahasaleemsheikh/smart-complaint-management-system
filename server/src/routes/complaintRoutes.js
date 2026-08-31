const express = require('express');
const {
  createComplaint,
  getComplaints,
  getComplaint,
  updateComplaint,
  assignComplaint,
  updateStatus,
  deleteComplaint,
} = require('../controllers/complaintController');
const { protect, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { ROLES } = require('../utils/constants');
const commentRoutes = require('./commentRoutes');

const router = express.Router();

// Everything below requires a valid token.
router.use(protect);

router
  .route('/')
  .get(getComplaints) // role-scoped inside the controller
  .post(upload.single('image'), createComplaint);

router
  .route('/:id')
  .get(getComplaint)
  .put(updateComplaint)
  .delete(requireRole(ROLES.ADMIN), deleteComplaint);

router.put('/:id/assign', requireRole(ROLES.ADMIN), assignComplaint);

// Staff move work forward, users close or reopen — the state machine decides
// which of those is legal, so both roles share one endpoint.
router.put('/:id/status', updateStatus);

// Comments on complaints
router.use('/:id/comments', commentRoutes);

module.exports = router;
