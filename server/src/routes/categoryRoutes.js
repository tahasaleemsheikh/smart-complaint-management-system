const express = require('express');
const {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require('../controllers/categoryController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// GET /api/categories is open so any resident or visitor can load categories
router.get('/', getCategories);

// Protected routes for admin management
router.use(protect);
router.post('/', requireRole(ROLES.ADMIN), createCategory);
router
  .route('/:id')
  .put(requireRole(ROLES.ADMIN), updateCategory)
  .delete(requireRole(ROLES.ADMIN), deleteCategory);

module.exports = router;
