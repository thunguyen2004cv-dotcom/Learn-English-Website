const Review = require('../models/Review');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const recalculateCourseRating = async (courseId) => {
  const stats = await Review.aggregate([
    { $match: { course: courseId } },
    {
      $group: {
        _id: '$course',
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  const avg = stats.length > 0 ? Number(stats[0].avg.toFixed(1)) : 0;
  const count = stats.length > 0 ? stats[0].count : 0;

  await Course.findByIdAndUpdate(courseId, {
    averageRating: avg,
    reviewCount: count,
  });

  return { averageRating: avg, reviewCount: count };
};

// @desc    Lấy danh sách đánh giá sao & nhận xét của khóa học
// @route   GET /api/courses/:courseId/reviews
// @access  Public
const getCourseReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ course: req.params.courseId })
    .populate('student', 'fullName avatar')
    .sort({ updatedAt: -1 })
    .lean();

  res.json({
    success: true,
    data: reviews,
  });
});

// @desc    Sinh viên đã ghi danh gửi hoặc cập nhật đánh giá khóa học (1 - 5 sao)
// @route   POST /api/courses/:courseId/reviews
// @access  Private (Student)
const upsertCourseReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;
  const numericRating = Number(rating);

  if (!numericRating || numericRating < 1 || numericRating > 5) {
    throw new ApiError(400, 'Vui lòng chọn mức đánh giá từ 1 đến 5 sao.');
  }

  const course = await Course.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const enrolled = await Enrollment.exists({
    student: req.user._id,
    course: course._id,
    status: { $nin: ['pending', 'rejected'] },
  });

  if (!enrolled) {
    throw new ApiError(403, 'Chỉ sinh viên đã tham gia khóa học mới có thể gửi đánh giá.');
  }

  const review = await Review.findOneAndUpdate(
    { course: course._id, student: req.user._id },
    {
      rating: numericRating,
      comment: comment ? String(comment).trim() : '',
    },
    { upsert: true, new: true, runValidators: true }
  ).populate('student', 'fullName avatar');

  const summary = await recalculateCourseRating(course._id);

  res.status(201).json({
    success: true,
    message: 'Cảm ơn bạn đã gửi đánh giá cho khóa học!',
    data: {
      review,
      ...summary,
    },
  });
});

module.exports = {
  getCourseReviews,
  upsertCourseReview,
};
