const express = require('express');
const {
  getCourseReviews,
  upsertCourseReview,
} = require('../controllers/reviewController');
const { protect, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/courses/:courseId/reviews', getCourseReviews);
router.post(
  '/courses/:courseId/reviews',
  protect,
  authorize('student'),
  upsertCourseReview
);

module.exports = router;
