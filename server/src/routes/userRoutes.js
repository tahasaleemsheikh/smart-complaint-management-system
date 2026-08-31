const express = require('express');
const {
  getUsers,
  getStaffOptions,
  createUser,
  updateUser,
  deleteUser,
} = require('../controllers/userController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// User management is admin-only, top to bottom.
router.use(protect, requireRole(ROLES.ADMIN));

router.get('/staff', getStaffOptions);
router.route('/').get(getUsers).post(createUser);
router.route('/:id').put(updateUser).delete(deleteUser);

module.exports = router;
