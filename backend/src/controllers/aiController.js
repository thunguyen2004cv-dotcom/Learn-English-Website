const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Submission = require('../models/Submission');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const {
  askCourseTutor,
  generateQuizDraft,
  suggestSubmissionFeedback,
} = require('../utils/aiService');

// @desc    Trợ giảng ảo AI giải đáp câu hỏi & tóm tắt bài học cho Sinh viên
// @route   POST /api/ai/courses/:courseId/tutor
// @access  Private
const askTutor = asyncHandler(async (req, res) => {
  const { question, materialId } = req.body;
  if (!question || !String(question).trim()) {
    throw new ApiError(400, 'Vui lòng nhập câu hỏi gửi tới Trợ giảng AI.');
  }

  const course = await Course.findById(req.params.courseId).lean();
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  if (req.user.role === 'student') {
    const enrolled = await Enrollment.exists({
      student: req.user._id,
      course: course._id,
      status: { $nin: ['pending', 'rejected'] },
    });
    if (!enrolled) {
      throw new ApiError(403, 'Bạn cần tham gia khóa học để sử dụng Trợ giảng AI.');
    }
  }

  const result = await askCourseTutor({
    course,
    question: String(question).trim(),
    materialId,
  });

  res.json({
    success: true,
    data: result,
  });
});

// @desc    Trợ lý AI gợi ý câu hỏi Trắc nghiệm từ nội dung khóa học cho Giảng viên
// @route   POST /api/ai/courses/:courseId/generate-quiz
// @access  Private (Owner Teacher / Admin)
const generateQuizByAi = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId).lean();
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền sử dụng Trợ lý AI cho khóa học này.');
  }

  const { topic, questionCount } = req.body;
  const result = await generateQuizDraft({
    course,
    topic,
    questionCount: questionCount || 4,
  });

  res.json({
    success: true,
    message: `Đã sinh tự động ${result.questions.length} câu hỏi trắc nghiệm từ nội dung khóa học.`,
    data: result,
  });
});

// @desc    Trợ lý AI gợi ý nhận xét & điểm số sơ bộ cho bài nộp tự luận
// @route   POST /api/ai/submissions/:submissionId/suggest-feedback
// @access  Private (Owner Teacher / Admin)
const suggestFeedbackByAi = asyncHandler(async (req, res) => {
  const submission = await Submission.findById(req.params.submissionId).populate({
    path: 'assignment',
    populate: { path: 'course', select: 'teacher title' },
  });

  if (!submission || !submission.assignment) {
    throw new ApiError(404, 'Không tìm thấy bài nộp của sinh viên.');
  }

  const isOwner = String(submission.assignment.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền chấm bài nộp này.');
  }

  const result = await suggestSubmissionFeedback({
    assignment: submission.assignment,
    submission,
  });

  res.json({
    success: true,
    data: result,
  });
});

module.exports = {
  askTutor,
  generateQuizByAi,
  suggestFeedbackByAi,
};
