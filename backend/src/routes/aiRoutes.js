const express = require('express');
const {
  askTutor,
  generateQuizByAi,
  suggestFeedbackByAi,
} = require('../controllers/aiController');
const { protect, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/courses/:courseId/tutor', askTutor);
router.post(
  '/courses/:courseId/generate-quiz',
  authorize('teacher', 'admin'),
  generateQuizByAi
);
router.post(
  '/submissions/:submissionId/suggest-feedback',
  authorize('teacher', 'admin'),
  suggestFeedbackByAi
);

module.exports = router;
