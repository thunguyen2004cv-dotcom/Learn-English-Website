const crypto = require('crypto');
const LiveSession = require('../models/LiveSession');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUsers } = require('../utils/notificationService');
const { emitToCourse } = require('../utils/socket');

// @desc    Danh sách lịch phòng học trực tiếp của khóa học
// @route   GET /api/courses/:courseId/live-sessions
// @access  Private
const getCourseLiveSessions = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';

  if (req.user.role === 'student') {
    const enrolled = await Enrollment.exists({
      student: req.user._id,
      course: course._id,
      status: { $nin: ['pending', 'rejected'] },
    });
    if (!enrolled) {
      throw new ApiError(403, 'Bạn cần ghi danh vào khóa học để truy cập phòng học trực tiếp.');
    }
  } else if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'Bạn không có quyền xem phòng học trực tiếp của lớp này.');
  }

  const sessions = await LiveSession.find({ course: course._id })
    .populate('attendees.student', 'fullName email')
    .sort({ scheduledStart: -1 })
    .lean();

  res.json({
    success: true,
    data: sessions,
  });
});

// @desc    Giảng viên tạo lịch Phòng học trực tiếp mới
// @route   POST /api/courses/:courseId/live-sessions
// @access  Private (Owner Teacher / Admin)
const createLiveSession = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn chỉ có thể mở phòng học trực tiếp cho lớp mình phụ trách.');
  }

  const { title, description, scheduledStart, durationMinutes, externalMeetingUrl } = req.body;
  if (!title || !scheduledStart) {
    throw new ApiError(400, 'Vui lòng nhập tiêu đề buổi học và thời gian bắt đầu.');
  }

  const roomSuffix = crypto.randomBytes(4).toString('hex');
  const roomCode = `EduClass_${course.code}_${roomSuffix}`;

  const session = await LiveSession.create({
    course: course._id,
    title: title.trim(),
    description: description || '',
    scheduledStart,
    durationMinutes: Number(durationMinutes) || 60,
    roomCode,
    externalMeetingUrl: externalMeetingUrl ? externalMeetingUrl.trim() : '',
    status: 'scheduled',
    attendees: [],
  });

  const enrolledStudents = await Enrollment.find({
    course: course._id,
    status: { $nin: ['pending', 'rejected'] },
  })
    .select('student')
    .lean();

  await notifyUsers({
    userIds: enrolledStudents.map((e) => e.student),
    title: `Lịch học trực tiếp mới: ${course.code}`,
    message: `Buổi học "${session.title}" diễn ra lúc ${new Date(
      session.scheduledStart
    ).toLocaleString('vi-VN')}.`,
    type: 'live',
    link: `/student/courses/${course._id}`,
    sendEmail: true,
  });

  emitToCourse(course._id, 'live:updated', session);

  res.status(201).json({
    success: true,
    message: 'Đã tạo lịch phòng học trực tiếp thành công.',
    data: session,
  });
});

// @desc    Giảng viên cập nhật trạng thái phòng học (scheduled -> live -> ended)
// @route   PATCH /api/live-sessions/:id/status
// @access  Private (Owner Teacher / Admin)
const updateLiveSessionStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!['scheduled', 'live', 'ended'].includes(status)) {
    throw new ApiError(400, 'Trạng thái buổi học không hợp lệ.');
  }

  const session = await LiveSession.findById(req.params.id).populate('course', 'title code teacher');
  if (!session) {
    throw new ApiError(404, 'Không tìm thấy buổi học trực tiếp.');
  }

  const isOwner = String(session.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền điều khiển buổi học này.');
  }

  session.status = status;
  await session.save();

  if (status === 'live') {
    const enrolledStudents = await Enrollment.find({
      course: session.course._id,
      status: { $nin: ['pending', 'rejected'] },
    })
      .select('student')
      .lean();

    await notifyUsers({
      userIds: enrolledStudents.map((e) => e.student),
      title: `🔴 ĐANG TRỰC TIẾP: Lớp ${session.course.code}`,
      message: `Giảng viên vừa bắt đầu buổi học "${session.title}". Vào lớp ngay để được điểm danh tự động!`,
      type: 'live',
      link: `/student/courses/${session.course._id}`,
    });
  }

  const populated = await LiveSession.findById(session._id)
    .populate('attendees.student', 'fullName email')
    .lean();

  emitToCourse(session.course._id, 'live:updated', populated);

  res.json({
    success: true,
    message:
      status === 'live'
        ? 'Phòng học trực tiếp đã bắt đầu phát sóng!'
        : status === 'ended'
        ? 'Đã kết thúc buổi học trực tiếp.'
        : 'Đã cập nhật trạng thái buổi học.',
    data: populated,
  });
});

// @desc    Tham gia phòng học trực tiếp & Tự động Điểm danh (Auto-Attendance)
// @route   POST /api/live-sessions/:id/join
// @access  Private
const joinLiveSession = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id).populate('course', 'teacher code');
  if (!session) {
    throw new ApiError(404, 'Không tìm thấy buổi học trực tiếp.');
  }

  if (req.user.role === 'student') {
    const enrolled = await Enrollment.exists({
      student: req.user._id,
      course: session.course._id,
      status: { $nin: ['pending', 'rejected'] },
    });
    if (!enrolled) {
      throw new ApiError(403, 'Bạn cần ghi danh vào khóa học trước khi vào phòng học trực tiếp.');
    }

    const existingIdx = session.attendees.findIndex(
      (a) => String(a.student) === String(req.user._id)
    );
    if (existingIdx >= 0) {
      session.attendees[existingIdx].lastJoinedAt = new Date();
      session.attendees[existingIdx].joinCount += 1;
    } else {
      session.attendees.push({
        student: req.user._id,
        firstJoinedAt: new Date(),
        lastJoinedAt: new Date(),
        joinCount: 1,
      });
    }
    await session.save();
  }

  const populated = await LiveSession.findById(session._id)
    .populate('attendees.student', 'fullName email')
    .lean();

  emitToCourse(session.course._id, 'live:updated', populated);

  res.json({
    success: true,
    message:
      req.user.role === 'student'
        ? 'Đã vào phòng học & ghi nhận điểm danh tự động thành công!'
        : 'Đã kết nối vào phòng giảng dạy trực tiếp.',
    data: populated,
  });
});

// @desc    Xóa lịch buổi học trực tiếp
// @route   DELETE /api/live-sessions/:id
// @access  Private (Owner Teacher / Admin)
const deleteLiveSession = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id).populate('course', 'teacher');
  if (!session) {
    throw new ApiError(404, 'Không tìm thấy buổi học trực tiếp.');
  }

  const isOwner = String(session.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xóa buổi học này.');
  }

  await session.deleteOne();
  emitToCourse(session.course._id, 'live:deleted', { _id: req.params.id });

  res.json({
    success: true,
    message: 'Đã xóa lịch buổi học trực tiếp.',
  });
});

module.exports = {
  getCourseLiveSessions,
  createLiveSession,
  updateLiveSessionStatus,
  joinLiveSession,
  deleteLiveSession,
};
