const express = require('express');
const {
  enrollCourse,
  updateEnrollmentApproval,
  getMyEnrollments,
  toggleMaterialProgress,
  addMaterialNote,
  deleteMaterialNote,
  downloadCertificate,
  verifyCertificate,
} = require('../controllers/enrollmentController');
const { protect, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/verify-certificate/:code', verifyCertificate);
router.get('/my-courses', protect, authorize('student'), getMyEnrollments);
router.patch(
  '/manage/:enrollmentId',
  protect,
  authorize('teacher', 'admin'),
  updateEnrollmentApproval
);
router.post('/:courseId', protect, authorize('student'), enrollCourse);
router.patch('/:courseId/progress', protect, authorize('student'), toggleMaterialProgress);
router.post('/:courseId/notes', protect, authorize('student'), addMaterialNote);
router.delete('/:courseId/notes/:noteId', protect, authorize('student'), deleteMaterialNote);
router.get('/:courseId/certificate', protect, authorize('student'), downloadCertificate);

module.exports = router;
