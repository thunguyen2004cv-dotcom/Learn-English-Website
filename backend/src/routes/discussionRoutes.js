const express = require('express');
const {
  getCourseDiscussions,
  createDiscussion,
  addDiscussionReply,
  toggleResolveDiscussion,
  deleteDiscussion,
} = require('../controllers/discussionController');
const { protect } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/courses/:courseId/discussions', protect, getCourseDiscussions);
router.post('/courses/:courseId/discussions', protect, createDiscussion);
router.post('/discussions/:id/replies', protect, addDiscussionReply);
router.patch('/discussions/:id/resolve', protect, toggleResolveDiscussion);
router.delete('/discussions/:id', protect, deleteDiscussion);

module.exports = router;
