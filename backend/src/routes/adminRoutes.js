const express = require('express');
const {
  getSystemStats,
  getAllUsers,
  toggleUserLock,
  updateTeacherApproval,
  getAllCoursesAdmin,
  getAuditLogs,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/stats', getSystemStats);
router.get('/users', getAllUsers);
router.patch('/users/:id/toggle-lock', toggleUserLock);
router.patch('/users/:id/teacher-approval', updateTeacherApproval);
router.get('/courses', getAllCoursesAdmin);
router.get('/audit-logs', getAuditLogs);

module.exports = router;
