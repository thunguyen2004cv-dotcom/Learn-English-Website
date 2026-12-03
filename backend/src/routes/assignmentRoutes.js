const express = require('express');
const {
  updateAssignment,
  deleteAssignment,
  submitAssignment,
  getMySubmission,
  getAssignmentSubmissions,
  checkAssignmentSimilarity,
  gradeSubmission,
} = require('../controllers/assignmentController');
const { protect, authorize } = require('../middlewares/authMiddleware');
const upload = require('../config/upload');

const router = express.Router();

router.put(
  '/assignments/:id',
  protect,
  authorize('teacher', 'admin'),
  upload.single('attachment'),
  updateAssignment
);
router.delete(
  '/assignments/:id',
  protect,
  authorize('teacher', 'admin'),
  deleteAssignment
);

router.post(
  '/assignments/:id/submit',
  protect,
  authorize('student'),
  upload.single('file'),
  submitAssignment
);
router.get(
  '/assignments/:id/my-submission',
  protect,
  authorize('student'),
  getMySubmission
);
router.get(
  '/assignments/:id/submissions',
  protect,
  authorize('teacher', 'admin'),
  getAssignmentSubmissions
);
router.get(
  '/assignments/:id/similarity',
  protect,
  authorize('teacher', 'admin'),
  checkAssignmentSimilarity
);
router.patch(
  '/submissions/:id/grade',
  protect,
  authorize('teacher', 'admin'),
  gradeSubmission
);

module.exports = router;
