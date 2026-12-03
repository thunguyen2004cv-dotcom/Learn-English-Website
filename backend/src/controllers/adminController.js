const User = require('../models/User');
const Category = require('../models/Category');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const LiveSession = require('../models/LiveSession');
const Discussion = require('../models/Discussion');
const AuditLog = require('../models/AuditLog');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUsers } = require('../utils/notificationService');
const { logAudit } = require('../utils/auditLogger');

// @desc    Lấy số liệu thống kê tổng quan & dữ liệu Biểu đồ cho Dashboard Admin
// @route   GET /api/admin/stats
// @access  Private (Admin)
const getSystemStats = asyncHandler(async (_req, res) => {
  const [
    totalUsers,
    studentsCount,
    teachersCount,
    pendingTeachersCount,
    adminsCount,
    lockedUsersCount,
    categoriesCount,
    coursesCount,
    enrollmentsCount,
    assignmentsCount,
    submissionsCount,
    quizzesCount,
    quizAttemptsCount,
    liveSessionsCount,
    discussionsCount,
    recentUsers,
    categoriesList,
    coursesByCategoryAgg,
    enrollmentsProgressList,
    gradedSubmissions,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'teacher' }),
    User.countDocuments({ role: 'teacher', teacherStatus: 'pending' }),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ isLocked: true }),
    Category.countDocuments(),
    Course.countDocuments(),
    Enrollment.countDocuments({ status: { $ne: 'rejected' } }),
    Assignment.countDocuments(),
    Submission.countDocuments(),
    Quiz.countDocuments(),
    QuizAttempt.countDocuments(),
    LiveSession.countDocuments(),
    Discussion.countDocuments(),
    User.find().select('-password').sort({ createdAt: -1 }).limit(5).lean(),
    Category.find().select('name').lean(),
    Course.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    Enrollment.find({ status: { $nin: ['pending', 'rejected'] } })
      .select('progressPercent')
      .lean(),
    Submission.find({ score: { $ne: null } })
      .populate('assignment', 'maxScore')
      .select('score assignment')
      .lean(),
  ]);

  // 1. Biểu đồ phân bố khóa học theo danh mục
  const catCountMap = new Map(coursesByCategoryAgg.map((i) => [String(i._id), i.count]));
  const coursesByCategory = categoriesList.map((cat) => ({
    name: cat.name,
    count: catCountMap.get(String(cat._id)) || 0,
  }));

  // 2. Biểu đồ tiến độ hoàn thành học liệu
  const progressDistribution = {
    completed: enrollmentsProgressList.filter((e) => e.progressPercent === 100).length,
    inProgress: enrollmentsProgressList.filter(
      (e) => e.progressPercent >= 40 && e.progressPercent < 100
    ).length,
    atRisk: enrollmentsProgressList.filter((e) => e.progressPercent < 40).length,
  };

  // 3. Biểu đồ phổ điểm bài tập (quy đổi thang 10)
  const scoreDistribution = [
    { label: 'Xuất sắc (8.5 - 10)', count: 0 },
    { label: 'Khá - Giỏi (7.0 - 8.4)', count: 0 },
    { label: 'Trung bình (5.0 - 6.9)', count: 0 },
    { label: 'Cần cố gắng (< 5.0)', count: 0 },
  ];

  gradedSubmissions.forEach((s) => {
    const max = s.assignment?.maxScore || 10;
    const norm10 = (Number(s.score) / max) * 10;
    if (norm10 >= 8.5) scoreDistribution[0].count += 1;
    else if (norm10 >= 7.0) scoreDistribution[1].count += 1;
    else if (norm10 >= 5.0) scoreDistribution[2].count += 1;
    else scoreDistribution[3].count += 1;
  });

  res.json({
    success: true,
    data: {
      totalUsers,
      studentsCount,
      teachersCount,
      pendingTeachersCount,
      adminsCount,
      lockedUsersCount,
      categoriesCount,
      coursesCount,
      enrollmentsCount,
      assignmentsCount,
      submissionsCount,
      quizzesCount,
      quizAttemptsCount,
      liveSessionsCount,
      discussionsCount,
      recentUsers,
      charts: {
        coursesByCategory,
        progressDistribution,
        scoreDistribution,
      },
    },
  });
});

// @desc    Danh sách người dùng trên hệ thống (hỗ trợ lọc, tìm kiếm & phân trang)
// @route   GET /api/admin/users
// @access  Private (Admin)
const getAllUsers = asyncHandler(async (req, res) => {
  const { search, role, status, teacherStatus, page, limit } = req.query;
  const filter = {};

  if (role && ['admin', 'teacher', 'student'].includes(role)) {
    filter.role = role;
  }

  if (status === 'locked') {
    filter.isLocked = true;
  } else if (status === 'active') {
    filter.isLocked = false;
  }

  if (teacherStatus && ['approved', 'pending', 'rejected'].includes(teacherStatus)) {
    filter.role = 'teacher';
    filter.teacherStatus = teacherStatus;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ fullName: regex }, { email: regex }];
  }

  let query = User.find(filter).select('-password').sort({ createdAt: -1 });
  let pagination = null;

  if (page && limit) {
    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(100, Math.max(1, Number(limit) || 10));
    const total = await User.countDocuments(filter);
    query = query.skip((p - 1) * l).limit(l);
    pagination = {
      page: p,
      limit: l,
      total,
      totalPages: Math.max(1, Math.ceil(total / l)),
    };
  }

  const users = await query.lean();

  res.json({
    success: true,
    data: users,
    ...(pagination ? { pagination } : {}),
  });
});

// @desc    Khóa / Mở khóa tài khoản người dùng
// @route   PATCH /api/admin/users/:id/toggle-lock
// @access  Private (Admin)
const toggleUserLock = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('-password');
  if (!user) {
    throw new ApiError(404, 'Không tìm thấy tài khoản người dùng.');
  }

  if (String(user._id) === String(req.user._id)) {
    throw new ApiError(400, 'Bạn không thể tự khóa tài khoản Quản trị viên của chính mình.');
  }

  user.isLocked = !user.isLocked;
  await user.save();

  await logAudit({
    actor: req.user,
    action: user.isLocked ? 'USER_LOCK' : 'USER_UNLOCK',
    targetType: 'User',
    targetName: `${user.fullName} (${user.email})`,
    details: user.isLocked ? 'Khóa tài khoản người dùng' : 'Mở khóa tài khoản người dùng',
  });

  res.json({
    success: true,
    message: user.isLocked
      ? `Đã khóa tài khoản "${user.fullName}".`
      : `Đã mở khóa tài khoản "${user.fullName}".`,
    data: user,
  });
});

// @desc    Admin phê duyệt hoặc từ chối hồ sơ đăng ký Giảng viên
// @route   PATCH /api/admin/users/:id/teacher-approval
// @access  Private (Admin)
const updateTeacherApproval = asyncHandler(async (req, res) => {
  const { status } = req.body; // 'approved' | 'rejected'
  if (!['approved', 'rejected'].includes(status)) {
    throw new ApiError(400, 'Trạng thái xét duyệt không hợp lệ (chỉ nhận approved hoặc rejected).');
  }

  const user = await User.findById(req.params.id).select('-password');
  if (!user || user.role !== 'teacher') {
    throw new ApiError(404, 'Không tìm thấy hồ sơ Giảng viên tương ứng.');
  }

  user.teacherStatus = status;
  await user.save();

  await notifyUsers({
    userIds: [user._id],
    title:
      status === 'approved'
        ? 'Hồ sơ Giảng viên đã được phê duyệt!'
        : 'Cập nhật trạng thái hồ sơ Giảng viên',
    message:
      status === 'approved'
        ? 'Chúc mừng! Quản trị viên đã phê duyệt tài khoản Giảng viên của bạn. Bạn đã có thể tạo lớp học mới.'
        : 'Hồ sơ đăng ký Giảng viên của bạn hiện chưa được phê duyệt. Vui lòng cập nhật thông tin và liên hệ Ban quản trị.',
    type: 'system',
    link: '/teacher',
    sendEmail: true,
  });

  await logAudit({
    actor: req.user,
    action: 'TEACHER_APPROVAL',
    targetType: 'User',
    targetName: `${user.fullName} (${user.email})`,
    details: status === 'approved' ? 'Phê duyệt quyền Giảng viên' : 'Từ chối hồ sơ Giảng viên',
  });

  res.json({
    success: true,
    message:
      status === 'approved'
        ? `Đã phê duyệt quyền Giảng viên cho "${user.fullName}".`
        : `Đã từ chối hồ sơ Giảng viên của "${user.fullName}".`,
    data: user,
  });
});

// @desc    Danh sách toàn bộ khóa học trên hệ thống
// @route   GET /api/admin/courses
// @access  Private (Admin)
const getAllCoursesAdmin = asyncHandler(async (req, res) => {
  const { search, category } = req.query;
  const filter = {};

  if (category) {
    filter.category = category;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ title: regex }, { code: regex }];
  }

  const courses = await Course.find(filter)
    .populate('category', 'name slug')
    .populate('teacher', 'fullName email')
    .sort({ createdAt: -1 })
    .lean();

  const courseIds = courses.map((c) => c._id);
  const [enrollCounts, assignCounts, quizCounts] = await Promise.all([
    Enrollment.aggregate([
      { $match: { course: { $in: courseIds }, status: { $nin: ['pending', 'rejected'] } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    Assignment.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    Quiz.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
  ]);

  const enrollMap = new Map(enrollCounts.map((i) => [String(i._id), i.count]));
  const assignMap = new Map(assignCounts.map((i) => [String(i._id), i.count]));
  const quizMap = new Map(quizCounts.map((i) => [String(i._id), i.count]));

  const data = courses.map((c) => ({
    ...c,
    materialsCount: (c.materials || []).length,
    studentCount: enrollMap.get(String(c._id)) || 0,
    assignmentCount: assignMap.get(String(c._id)) || 0,
    quizCount: quizMap.get(String(c._id)) || 0,
  }));

  res.json({
    success: true,
    data,
  });
});

// @desc    Lấy danh sách Nhật ký hoạt động hệ thống (Audit Logs)
// @route   GET /api/admin/audit-logs
// @access  Private (Admin)
const getAuditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

  const [total, logs] = await Promise.all([
    AuditLog.countDocuments(),
    AuditLog.find()
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  res.json({
    success: true,
    data: logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

module.exports = {
  getSystemStats,
  getAllUsers,
  toggleUserLock,
  updateTeacherApproval,
  getAllCoursesAdmin,
  getAuditLogs,
};
