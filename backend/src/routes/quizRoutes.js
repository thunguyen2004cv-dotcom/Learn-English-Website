const express = require('express');
const {
  getCourseQuizzes,
  createQuiz,
  deleteQuiz,
  submitQuizAttempt,
  getQuizAttemptsForTeacher,
} = require('../controllers/quizController');
const { protect, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/courses/:courseId/quizzes', protect, getCourseQuizzes);
router.post(
  '/courses/:courseId/quizzes',
  protect,
  authorize('teacher', 'admin'),
  createQuiz
);
router.delete('/quizzes/:id', protect, authorize('teacher', 'admin'), deleteQuiz);
router.post('/quizzes/:id/attempt', protect, authorize('student'), submitQuizAttempt);
router.get(
  '/quizzes/:id/attempts',
  protect,
  authorize('teacher', 'admin'),
  getQuizAttemptsForTeacher
);

module.exports = router;
