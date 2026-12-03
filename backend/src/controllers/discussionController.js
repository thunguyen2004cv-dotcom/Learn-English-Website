const Discussion = require('../models/Discussion');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUsers } = require('../utils/notificationService');
const { emitToCourse } = require('../utils/socket');

const ensureCourseParticipant = async (courseId, user) => {
  const course = await Course.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(user._id);
  const isAdmin = user.role === 'admin';

  if (user.role === 'student') {
    const enrolled = await Enrollment.exists({
      student: user._id,
      course: course._id,
      status: { $nin: ['pending', 'rejected'] },
    });
    if (!enrolled) {
      throw new ApiError(403, 'Bạn cần ghi danh vào khóa học để tham gia thảo luận.');
    }
  } else if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'Bạn không có quyền truy cập diễn đàn lớp học này.');
  }

  return { course, isOwner, isAdmin };
};

// @desc    Lấy danh sách thảo luận / hỏi đáp trong khóa học
// @route   GET /api/courses/:courseId/discussions
// @access  Private
const getCourseDiscussions = asyncHandler(async (req, res) => {
  const { course } = await ensureCourseParticipant(req.params.courseId, req.user);
  const filter = { course: course._id };

  if (req.query.materialId) {
    filter.materialId = req.query.materialId;
  }

  const discussions = await Discussion.find(filter)
    .populate('author', 'fullName role avatar')
    .populate('replies.author', 'fullName role avatar')
    .sort({ isPinned: -1, createdAt: -1 })
    .lean();

  res.json({
    success: true,
    data: discussions,
  });
});

// @desc    Tạo chủ đề hỏi đáp mới
// @route   POST /api/courses/:courseId/discussions
// @access  Private
const createDiscussion = asyncHandler(async (req, res) => {
  const { course } = await ensureCourseParticipant(req.params.courseId, req.user);
  const { title, content, materialId } = req.body;

  if (!title || !content) {
    throw new ApiError(400, 'Vui lòng nhập đầy đủ tiêu đề và nội dung câu hỏi.');
  }

  const created = await Discussion.create({
    course: course._id,
    materialId: materialId || null,
    author: req.user._id,
    title: title.trim(),
    content: content.trim(),
  });

  const populated = await Discussion.findById(created._id)
    .populate('author', 'fullName role avatar')
    .populate('replies.author', 'fullName role avatar')
    .lean();

  emitToCourse(course._id, 'discussion:created', populated);

  // Nếu sinh viên đặt câu hỏi -> báo cho giảng viên phụ trách
  if (String(req.user._id) !== String(course.teacher)) {
    await notifyUsers({
      userIds: [course.teacher],
      title: `Câu hỏi mới trong lớp ${course.code}`,
      message: `${req.user.fullName} vừa đặt câu hỏi: "${populated.title}"`,
      type: 'discussion',
      link: `/teacher/courses/${course._id}`,
    });
  }

  res.status(201).json({
    success: true,
    message: 'Đã đăng câu hỏi lên diễn đàn lớp học.',
    data: populated,
  });
});

// @desc    Phản hồi trong một chủ đề thảo luận
// @route   POST /api/discussions/:id/replies
// @access  Private
const addDiscussionReply = asyncHandler(async (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) {
    throw new ApiError(400, 'Vui lòng nhập nội dung phản hồi.');
  }

  const discussion = await Discussion.findById(req.params.id);
  if (!discussion) {
    throw new ApiError(404, 'Không tìm thấy chủ đề thảo luận.');
  }

  const { course } = await ensureCourseParticipant(discussion.course, req.user);

  discussion.replies.push({
    author: req.user._id,
    content: content.trim(),
    createdAt: new Date(),
  });

  // Nếu giảng viên trả lời thì tự động gợi ý/đánh dấu hỗ trợ
  if (req.user.role === 'teacher') {
    discussion.isResolved = true;
  }

  await discussion.save();

  const populated = await Discussion.findById(discussion._id)
    .populate('author', 'fullName role avatar')
    .populate('replies.author', 'fullName role avatar')
    .lean();

  emitToCourse(course._id, 'discussion:updated', populated);

  if (String(discussion.author) !== String(req.user._id)) {
    await notifyUsers({
      userIds: [discussion.author],
      title: `Phản hồi mới cho câu hỏi của bạn`,
      message: `${req.user.fullName} vừa trả lời chủ đề "${discussion.title}" trong lớp ${course.code}.`,
      type: 'discussion',
      link:
        req.user.role === 'teacher'
          ? `/student/courses/${course._id}`
          : `/teacher/courses/${course._id}`,
    });
  }

  res.status(201).json({
    success: true,
    message: 'Đã gửi phản hồi thảo luận.',
    data: populated,
  });
});

// @desc    Đánh dấu đã giải đáp câu hỏi
// @route   PATCH /api/discussions/:id/resolve
// @access  Private
const toggleResolveDiscussion = asyncHandler(async (req, res) => {
  const discussion = await Discussion.findById(req.params.id);
  if (!discussion) {
    throw new ApiError(404, 'Không tìm thấy chủ đề thảo luận.');
  }

  const { course, isOwner, isAdmin } = await ensureCourseParticipant(discussion.course, req.user);
  const isAuthor = String(discussion.author) === String(req.user._id);

  if (!isAuthor && !isOwner && !isAdmin) {
    throw new ApiError(403, 'Chỉ người đặt câu hỏi hoặc giảng viên mới có thể đổi trạng thái.');
  }

  discussion.isResolved = !discussion.isResolved;
  await discussion.save();

  const populated = await Discussion.findById(discussion._id)
    .populate('author', 'fullName role avatar')
    .populate('replies.author', 'fullName role avatar')
    .lean();

  emitToCourse(course._id, 'discussion:updated', populated);

  res.json({
    success: true,
    message: discussion.isResolved
      ? 'Đã đánh dấu câu hỏi được giải đáp.'
      : 'Đã mở lại chủ đề thảo luận.',
    data: populated,
  });
});

// @desc    Xóa chủ đề thảo luận
// @route   DELETE /api/discussions/:id
// @access  Private
const deleteDiscussion = asyncHandler(async (req, res) => {
  const discussion = await Discussion.findById(req.params.id);
  if (!discussion) {
    throw new ApiError(404, 'Không tìm thấy chủ đề thảo luận.');
  }

  const { course, isOwner, isAdmin } = await ensureCourseParticipant(discussion.course, req.user);
  const isAuthor = String(discussion.author) === String(req.user._id);

  if (!isAuthor && !isOwner && !isAdmin) {
    throw new ApiError(403, 'Bạn không có quyền xóa chủ đề này.');
  }

  await discussion.deleteOne();
  emitToCourse(course._id, 'discussion:deleted', { _id: req.params.id });

  res.json({
    success: true,
    message: 'Đã xóa chủ đề thảo luận.',
  });
});

module.exports = {
  getCourseDiscussions,
  createDiscussion,
  addDiscussionReply,
  toggleResolveDiscussion,
  deleteDiscussion,
};
