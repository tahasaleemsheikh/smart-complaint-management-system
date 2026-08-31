const express = require('express');
const {
  getSummary,
  getByCategory,
  getByPriority,
  getMonthly,
  getStaffPerformance,
  getSlaStats,
} = require('../controllers/analyticsController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(protect);

// These four are role-scoped inside the controller, so all three dashboards
// can call the same endpoints and get numbers appropriate to the caller.
router.get('/summary', getSummary);
router.get('/by-category', getByCategory);
router.get('/by-priority', getByPriority);
router.get('/monthly', getMonthly);

// Comparing staff against each other is an admin-only view.
router.get('/staff-performance', requireRole(ROLES.ADMIN), getStaffPerformance);

// SLA compliance metrics (role-scoped like summary)
router.get('/sla', getSlaStats);

module.exports = router;
