const express = require('express');
const {
  getCourseLiveSessions,
  createLiveSession,
  updateLiveSessionStatus,
  joinLiveSession,
  deleteLiveSession,
} = require('../controllers/liveSessionController');
const { protect, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/courses/:courseId/live-sessions', protect, getCourseLiveSessions);
router.post(
  '/courses/:courseId/live-sessions',
  protect,
  authorize('teacher', 'admin'),
  createLiveSession
);
router.patch(
  '/live-sessions/:id/status',
  protect,
  authorize('teacher', 'admin'),
  updateLiveSessionStatus
);
router.post('/live-sessions/:id/join', protect, joinLiveSession);
router.delete(
  '/live-sessions/:id',
  protect,
  authorize('teacher', 'admin'),
  deleteLiveSession
);

module.exports = router;
