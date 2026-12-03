const crypto = require('crypto');
const Course = require('../models/Course');
const Category = require('../models/Category');
const Enrollment = require('../models/Enrollment');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const LiveSession = require('../models/LiveSession');
const Discussion = require('../models/Discussion');
const Review = require('../models/Review');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUsers } = require('../utils/notificationService');
const { logAudit } = require('../utils/auditLogger');

const buildCertificateCode = (courseCode = 'EDU') => {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CERT-${String(courseCode).toUpperCase()}-${rand}`;
};

const sortCourseMaterials = (materials = []) =>
  [...materials].sort((a, b) => (a.order || 0) - (b.order || 0));

const enrichCoursesWithMetrics = async (courses, includeInviteCode = false) => {
  const courseIds = courses.map((c) => c._id);

  const [enrollCounts, pendingCounts, assignCounts, quizCounts, liveCounts] = await Promise.all([
    Enrollment.aggregate([
      { $match: { course: { $in: courseIds }, status: { $ne: 'rejected' } } },
      {
        $group: {
          _id: '$course',
          approvedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 0, 1] },
          },
          pendingCount: {
            $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
          },
        },
      },
    ]),
    Promise.resolve([]),
    Assignment.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    Quiz.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    LiveSession.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
  ]);
  void pendingCounts;

  const enrollMap = new Map(enrollCounts.map((i) => [String(i._id), i]));
  const assignMap = new Map(assignCounts.map((i) => [String(i._id), i.count]));
  const quizMap = new Map(quizCounts.map((i) => [String(i._id), i.count]));
  const liveMap = new Map(liveCounts.map((i) => [String(i._id), i.count]));

  return courses.map((c) => {
    const plain = typeof c.toObject === 'function' ? c.toObject() : { ...c };
    const hasInviteCode = Boolean(plain.inviteCode);
    if (!includeInviteCode) {
      delete plain.inviteCode;
    }
    const eStat = enrollMap.get(String(plain._id)) || { approvedCount: 0, pendingCount: 0 };

    return {
      ...plain,
      hasInviteCode,
      materialsCount: (plain.materials || []).length,
      studentCount: eStat.approvedCount,
      pendingEnrollmentCount: eStat.pendingCount,
      assignmentCount: assignMap.get(String(plain._id)) || 0,
      quizCount: quizMap.get(String(plain._id)) || 0,
      liveSessionCount: liveMap.get(String(plain._id)) || 0,
    };
  });
};

const recalculateCourseEnrollmentsProgress = async (course) => {
  const totalMaterials = course.materials.length;
  const validMaterialIds = new Set(course.materials.map((m) => String(m._id)));
  const enrollments = await Enrollment.find({ course: course._id });

  await Promise.all(
    enrollments.map(async (enrollment) => {
      enrollment.completedMaterials = (enrollment.completedMaterials || []).filter((id) =>
        validMaterialIds.has(String(id))
      );
      enrollment.notes = (enrollment.notes || []).filter(
        (n) => !n.materialId || validMaterialIds.has(String(n.materialId))
      );
      enrollment.progressPercent =
        totalMaterials === 0
          ? 0
          : Math.min(100, Math.round((enrollment.completedMaterials.length / totalMaterials) * 100));

      if (
        totalMaterials > 0 &&
        enrollment.progressPercent === 100 &&
        enrollment.status === 'approved' &&
        !enrollment.certificateCode
      ) {
        enrollment.certificateCode = buildCertificateCode(course.code);
        enrollment.certificateIssuedAt = new Date();
      }
      await enrollment.save();
    })
  );
};

// @desc    Danh sách khóa học đang mở (công khai, hỗ trợ lọc & phân trang tùy chọn)
// @route   GET /api/courses
// @access  Public
const getPublicCourses = asyncHandler(async (req, res) => {
  const { search, category, page, limit } = req.query;
  const filter = { isPublished: true };

  if (category) {
    filter.category = category;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ title: regex }, { code: regex }, { description: regex }];
  }

  let query = Course.find(filter)
    .select('-materials.content -materials.fileUrl -materials.videoUrl')
    .populate('category', 'name slug')
    .populate('teacher', 'fullName email avatar bio')
    .sort({ createdAt: -1 });

  let pagination = null;
  if (page && limit) {
    const p = Math.max(1, Number(page) || 1);
    const l = Math.min(50, Math.max(1, Number(limit) || 9));
    const total = await Course.countDocuments(filter);
    query = query.skip((p - 1) * l).limit(l);
    pagination = {
      page: p,
      limit: l,
      total,
      totalPages: Math.max(1, Math.ceil(total / l)),
    };
  }

  const courses = await query.lean();
  const data = await enrichCoursesWithMetrics(courses, false);

  res.json({
    success: true,
    data,
    ...(pagination ? { pagination } : {}),
  });
});

// @desc    Danh sách khóa học do giảng viên hiện tại phụ trách
// @route   GET /api/courses/my-teaching
// @access  Private (Teacher)
const getMyTeachingCourses = asyncHandler(async (req, res) => {
  const courses = await Course.find({ teacher: req.user._id })
    .populate('category', 'name slug')
    .populate('teacher', 'fullName email avatar')
    .sort({ createdAt: -1 })
    .lean();

  const data = await enrichCoursesWithMetrics(courses, true);

  res.json({
    success: true,
    data,
  });
});

// @desc    Chi tiết khóa học (ẩn liên kết tài liệu nếu sinh viên chưa được duyệt ghi danh)
// @route   GET /api/courses/:id
// @access  Public / Optional Auth
const getCourseById = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id)
    .populate('category', 'name slug')
    .populate('teacher', 'fullName email avatar bio');

  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwnerTeacher =
    req.user && String(course.teacher._id) === String(req.user._id);
  const isAdmin = req.user && req.user.role === 'admin';

  if (!course.isPublished && !isOwnerTeacher && !isAdmin) {
    throw new ApiError(403, 'Khóa học này hiện đang tạm đóng.');
  }

  let enrollment = null;
  if (req.user && req.user.role === 'student') {
    enrollment = await Enrollment.findOne({
      student: req.user._id,
      course: course._id,
    }).lean();
  }

  const isApprovedStudent = Boolean(enrollment && enrollment.status !== 'pending' && enrollment.status !== 'rejected');
  const canAccessFullContent = Boolean(isApprovedStudent || isOwnerTeacher || isAdmin);

  const [studentCount, pendingEnrollmentCount, assignmentCount, quizCount, liveSessionCount] =
    await Promise.all([
      Enrollment.countDocuments({ course: course._id, status: { $nin: ['pending', 'rejected'] } }),
      Enrollment.countDocuments({ course: course._id, status: 'pending' }),
      Assignment.countDocuments({ course: course._id }),
      Quiz.countDocuments({ course: course._id }),
      LiveSession.countDocuments({ course: course._id }),
    ]);

  const courseObj = course.toObject();
  const hasInviteCode = Boolean(courseObj.inviteCode);
  if (!isOwnerTeacher && !isAdmin) {
    delete courseObj.inviteCode;
  }

  courseObj.materials = sortCourseMaterials(courseObj.materials);

  if (!canAccessFullContent) {
    courseObj.materials = courseObj.materials.map((m) => ({
      _id: m._id,
      chapter: m.chapter,
      order: m.order,
      title: m.title,
      type: m.type,
      description: m.description,
      createdAt: m.createdAt,
    }));
  }

  res.json({
    success: true,
    data: {
      ...courseObj,
      hasInviteCode,
      studentCount,
      pendingEnrollmentCount,
      assignmentCount,
      quizCount,
      liveSessionCount,
      isEnrolled: isApprovedStudent,
      enrollmentStatus: enrollment?.status || null,
      enrollment,
      canAccessFullContent,
    },
  });
});

// @desc    Giảng viên tạo khóa học mới
// @route   POST /api/courses
// @access  Private (Teacher)
const createCourse = asyncHandler(async (req, res) => {
  if (req.user.role === 'teacher' && req.user.teacherStatus === 'pending') {
    throw new ApiError(
      403,
      'Hồ sơ Giảng viên của bạn đang chờ Quản trị viên phê duyệt trước khi tạo lớp học.'
    );
  }
  if (req.user.role === 'teacher' && req.user.teacherStatus === 'rejected') {
    throw new ApiError(
      403,
      'Hồ sơ Giảng viên của bạn chưa được phê duyệt. Vui lòng liên hệ Quản trị viên.'
    );
  }

  const {
    title,
    code,
    description,
    thumbnail,
    category,
    isPublished,
    inviteCode,
    requiresApproval,
    maxStudents,
    sequentialLearning,
  } = req.body;

  if (!title || !code || !description || !category) {
    throw new ApiError(
      400,
      'Vui lòng nhập đầy đủ tên khóa học, mã lớp, danh mục và mô tả.'
    );
  }

  const categoryExists = await Category.findById(category);
  if (!categoryExists) {
    throw new ApiError(404, 'Danh mục khóa học đã chọn không tồn tại.');
  }

  const course = await Course.create({
    title,
    code,
    description,
    thumbnail: thumbnail || '',
    category,
    teacher: req.user._id,
    isPublished: isPublished !== undefined ? Boolean(isPublished) : true,
    inviteCode: inviteCode ? String(inviteCode).trim().toUpperCase() : '',
    requiresApproval: Boolean(requiresApproval),
    maxStudents: maxStudents ? Math.max(0, Number(maxStudents)) : 0,
    sequentialLearning: Boolean(sequentialLearning),
  });

  await logAudit({
    actor: req.user,
    action: 'COURSE_CREATE',
    targetType: 'Course',
    targetName: `[${course.code}] ${course.title}`,
    details: 'Giảng viên khởi tạo lớp học mới.',
  });

  const populated = await Course.findById(course._id)
    .populate('category', 'name slug')
    .populate('teacher', 'fullName email avatar');

  res.status(201).json({
    success: true,
    message: 'Tạo khóa học mới thành công.',
    data: populated,
  });
});

// @desc    Cập nhật thông tin khóa học
// @route   PUT /api/courses/:id
// @access  Private (Owner Teacher / Admin)
const updateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn chỉ có thể chỉnh sửa khóa học do mình phụ trách.');
  }

  const {
    title,
    code,
    description,
    thumbnail,
    category,
    isPublished,
    inviteCode,
    requiresApproval,
    maxStudents,
    sequentialLearning,
  } = req.body;

  if (category) {
    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      throw new ApiError(404, 'Danh mục đã chọn không tồn tại.');
    }
    course.category = category;
  }

  if (title !== undefined) course.title = title;
  if (code !== undefined) course.code = code;
  if (description !== undefined) course.description = description;
  if (thumbnail !== undefined) course.thumbnail = thumbnail;
  if (isPublished !== undefined) course.isPublished = Boolean(isPublished);
  if (inviteCode !== undefined) {
    course.inviteCode = String(inviteCode).trim().toUpperCase();
  }
  if (requiresApproval !== undefined) {
    course.requiresApproval = Boolean(requiresApproval);
  }
  if (maxStudents !== undefined) {
    course.maxStudents = Math.max(0, Number(maxStudents) || 0);
  }
  if (sequentialLearning !== undefined) {
    course.sequentialLearning = Boolean(sequentialLearning);
  }

  const prevPublished = course.isPublished;
  await course.save();

  await logAudit({
    actor: req.user,
    action:
      isPublished !== undefined && Boolean(isPublished) !== prevPublished
        ? Boolean(isPublished)
          ? 'COURSE_PUBLISH'
          : 'COURSE_UNPUBLISH'
        : 'COURSE_UPDATE',
    targetType: 'Course',
    targetName: `[${course.code}] ${course.title}`,
    details:
      isPublished !== undefined && Boolean(isPublished) !== prevPublished
        ? Boolean(isPublished)
          ? 'Mở hiển thị công khai khóa học.'
          : 'Tạm ẩn khóa học khỏi danh sách công khai.'
        : 'Cập nhật thông tin cấu hình khóa học.',
  });

  const updated = await Course.findById(course._id)
    .populate('category', 'name slug')
    .populate('teacher', 'fullName email avatar');

  res.json({
    success: true,
    message: 'Cập nhật khóa học thành công.',
    data: updated,
  });
});

// @desc    Xóa khóa học và toàn bộ dữ liệu liên quan
// @route   DELETE /api/courses/:id
// @access  Private (Owner Teacher / Admin)
const deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xóa khóa học này.');
  }

  const assignments = await Assignment.find({ course: course._id }).select('_id');
  const assignmentIds = assignments.map((a) => a._id);

  await Promise.all([
    Submission.deleteMany({ assignment: { $in: assignmentIds } }),
    Assignment.deleteMany({ course: course._id }),
    QuizAttempt.deleteMany({ course: course._id }),
    Quiz.deleteMany({ course: course._id }),
    LiveSession.deleteMany({ course: course._id }),
    Discussion.deleteMany({ course: course._id }),
    Review.deleteMany({ course: course._id }),
    Enrollment.deleteMany({ course: course._id }),
    Notification.deleteMany({ link: { $regex: String(course._id) } }),
    course.deleteOne(),
  ]);

  await logAudit({
    actor: req.user,
    action: 'COURSE_DELETE',
    targetType: 'Course',
    targetName: `[${course.code}] ${course.title}`,
    details: 'Xóa khóa học và toàn bộ dữ liệu liên quan.',
  });

  res.json({
    success: true,
    message: 'Đã xóa khóa học và dữ liệu liên quan.',
  });
});

// @desc    Đăng tải tài liệu học tập (PDF, Video Link, Bài đọc) theo Chương/Học phần
// @route   POST /api/courses/:id/materials
// @access  Private (Owner Teacher / Admin)
const addMaterial = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn chỉ có thể thêm học liệu vào khóa học của mình.');
  }

  const { title, type, chapter, description, videoUrl, content } = req.body;

  if (!title || !type) {
    throw new ApiError(400, 'Vui lòng nhập tiêu đề và chọn loại tài liệu.');
  }

  const nextOrder =
    course.materials.length > 0
      ? Math.max(...course.materials.map((m) => m.order || 0)) + 1
      : 1;

  const newMaterial = {
    chapter: chapter && chapter.trim() ? chapter.trim() : 'Chương 1: Kiến thức nền tảng',
    order: nextOrder,
    title: title.trim(),
    type,
    description: description || '',
    fileUrl: '',
    fileName: '',
    videoUrl: '',
    content: '',
  };

  if (type === 'pdf') {
    if (!req.file && !req.body.fileUrl) {
      throw new ApiError(400, 'Vui lòng chọn tệp tài liệu (PDF/Slide/Tài liệu) để tải lên.');
    }
    if (req.file) {
      const originalDecoded = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
      newMaterial.fileUrl = `/uploads/${req.file.filename}`;
      newMaterial.fileName = originalDecoded;
    } else {
      newMaterial.fileUrl = req.body.fileUrl;
      newMaterial.fileName = req.body.fileName || 'Tai-lieu.pdf';
    }
  } else if (type === 'video') {
    if (!videoUrl || !videoUrl.trim()) {
      throw new ApiError(400, 'Vui lòng nhập đường dẫn Video bài giảng (YouTube/Vimeo/MP4).');
    }
    newMaterial.videoUrl = videoUrl.trim();
  } else if (type === 'reading') {
    if (!content || !content.trim()) {
      throw new ApiError(400, 'Vui lòng nhập nội dung bài đọc.');
    }
    newMaterial.content = content.trim();
  } else {
    throw new ApiError(400, 'Loại tài liệu không hợp lệ.');
  }

  course.materials.push(newMaterial);
  await course.save();
  await recalculateCourseEnrollmentsProgress(course);

  // Thông báo cho toàn bộ sinh viên đã ghi danh trong lớp
  const enrolledStudents = await Enrollment.find({
    course: course._id,
    status: { $nin: ['pending', 'rejected'] },
  })
    .select('student')
    .lean();

  await notifyUsers({
    userIds: enrolledStudents.map((e) => e.student),
    title: `Học liệu mới trong lớp ${course.code}`,
    message: `Giảng viên vừa đăng bài học "${newMaterial.title}" (${newMaterial.chapter}).`,
    type: 'material',
    link: `/student/courses/${course._id}`,
    sendEmail: true,
  });

  res.status(201).json({
    success: true,
    message: 'Đã đăng tải học liệu mới vào khóa học.',
    data: sortCourseMaterials(course.materials),
  });
});

// @desc    Sắp xếp thứ tự bài giảng (lên / xuống)
// @route   PATCH /api/courses/:id/materials/:matId/move
// @access  Private (Owner Teacher / Admin)
const moveMaterialOrder = asyncHandler(async (req, res) => {
  const { direction } = req.body; // 'up' | 'down'
  const course = await Course.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền sắp xếp học liệu của khóa học này.');
  }

  const sorted = sortCourseMaterials(course.materials);
  sorted.forEach((m, idx) => {
    m.order = idx + 1;
  });

  const idx = sorted.findIndex((m) => String(m._id) === String(req.params.matId));
  if (idx === -1) {
    throw new ApiError(404, 'Không tìm thấy bài giảng.');
  }

  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx >= 0 && swapIdx < sorted.length) {
    const tempOrder = sorted[idx].order;
    sorted[idx].order = sorted[swapIdx].order;
    sorted[swapIdx].order = tempOrder;
  }

  course.materials = sorted.sort((a, b) => a.order - b.order);
  await course.save();

  res.json({
    success: true,
    message: 'Đã cập nhật thứ tự bài giảng.',
    data: sortCourseMaterials(course.materials),
  });
});

// @desc    Xóa tài liệu khỏi khóa học
// @route   DELETE /api/courses/:id/materials/:matId
// @access  Private (Owner Teacher / Admin)
const deleteMaterial = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xóa tài liệu của khóa học này.');
  }

  const matIndex = course.materials.findIndex(
    (m) => String(m._id) === String(req.params.matId)
  );
  if (matIndex === -1) {
    throw new ApiError(404, 'Không tìm thấy tài liệu học tập.');
  }

  const deletedMatId = course.materials[matIndex]._id;
  course.materials.splice(matIndex, 1);
  await course.save();
  await Promise.all([
    recalculateCourseEnrollmentsProgress(course),
    Discussion.updateMany(
      { course: course._id, materialId: deletedMatId },
      { $set: { materialId: null } }
    ),
  ]);

  res.json({
    success: true,
    message: 'Đã xóa học liệu khỏi khóa học.',
    data: sortCourseMaterials(course.materials),
  });
});

module.exports = {
  getPublicCourses,
  getMyTeachingCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
  addMaterial,
  moveMaterialOrder,
  deleteMaterial,
};
