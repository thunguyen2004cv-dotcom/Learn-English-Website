const express = require('express');
const {
  getPublicCourses,
  getMyTeachingCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  addMaterial,
  moveMaterialOrder,
  deleteMaterial,
} = require('../controllers/courseController');
const {
  getCourseStudents,
  exportCourseGradebookCsv,
} = require('../controllers/enrollmentController');
const {
  getCourseAssignments,
  createAssignment,
} = require('../controllers/assignmentController');
const { protect, optionalAuth, authorize } = require('../middlewares/authMiddleware');
const upload = require('../config/upload');

const router = express.Router();

router.get('/', getPublicCourses);
router.get('/my-teaching', protect, authorize('teacher'), getMyTeachingCourses);

router.get(
  '/:courseId/students',
  protect,
  authorize('teacher', 'admin'),
  getCourseStudents
);
router.get(
  '/:courseId/gradebook/export',
  protect,
  authorize('teacher', 'admin'),
  exportCourseGradebookCsv
);
router.get('/:courseId/assignments', protect, getCourseAssignments);
router.post(
  '/:courseId/assignments',
  protect,
  authorize('teacher', 'admin'),
  upload.single('attachment'),
  createAssignment
);

router.get('/:id', optionalAuth, getCourseById);
router.post('/', protect, authorize('teacher'), createCourse);
router.put('/:id', protect, authorize('teacher', 'admin'), updateCourse);
router.delete('/:id', protect, authorize('teacher', 'admin'), deleteCourse);

router.post(
  '/:id/materials',
  protect,
  authorize('teacher', 'admin'),
  upload.single('file'),
  addMaterial
);
router.patch(
  '/:id/materials/:matId/move',
  protect,
  authorize('teacher', 'admin'),
  moveMaterialOrder
);
router.delete(
  '/:id/materials/:matId',
  protect,
  authorize('teacher', 'admin'),
  deleteMaterial
);

module.exports = router;
