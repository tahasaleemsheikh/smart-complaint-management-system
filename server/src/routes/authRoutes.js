const express = require('express');
const {
  register,
  login,
  refreshToken,
  logout,
  unlockUser,
  getMe,
  updateMe,
} = require('../controllers/authController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/refresh', refreshToken);
router.post('/logout', protect, logout);
router.post('/unlock/:id', protect, requireRole(ROLES.ADMIN), unlockUser);
router.get('/me', protect, getMe);
router.put('/me', protect, updateMe);

module.exports = router;
