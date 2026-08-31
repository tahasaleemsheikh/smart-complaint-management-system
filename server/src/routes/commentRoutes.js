const express = require('express');
const { createComment, getComments, deleteComment } = require('../controllers/commentController');
const { protect } = require('../middleware/auth');

const router = express.Router({ mergeParams: true }); // mergeParams to access :id from parent

router.use(protect);

// POST /api/complaints/:id/comments — add a comment
router.post('/', createComment);

// GET /api/complaints/:id/comments — list comments
router.get('/', getComments);

// DELETE /api/complaints/:id/comments/:commentId — delete own comment
router.delete('/:commentId', deleteComment);

module.exports = router;
