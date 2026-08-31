const express = require('express');
const {
  exportComplaints_CSV,
  exportComplaints_Excel,
  exportComplaints_PDF,
} = require('../controllers/exportController');
const { protect } = require('../middleware/auth');
const { exportLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

// All exports require authentication and rate limiting
router.use(protect);
router.use(exportLimiter);

// CSV export
router.get('/complaints/csv', exportComplaints_CSV);

// Excel export
router.get('/complaints/excel', exportComplaints_Excel);

// PDF export
router.get('/complaints/pdf', exportComplaints_PDF);

module.exports = router;
