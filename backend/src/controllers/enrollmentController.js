const crypto = require('crypto');
const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const LiveSession = require('../models/LiveSession');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUsers } = require('../utils/notificationService');
const { generateCertificatePdfBuffer } = require('../utils/certificateGenerator');

const buildCertificateCode = (courseCode = 'EDU') => {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CERT-${String(courseCode).toUpperCase()}-${rand}`;
};

const computeGradebookForCourse = async (course) => {
  const [enrollments, assignments, quizzes, liveSessions] = await Promise.all([
    Enrollment.find({ course: course._id })
      .populate('student', 'fullName email avatar isLocked createdAt')
      .sort({ enrolledAt: -1 })
      .lean(),
    Assignment.find({ course: course._id }).select('_id maxScore').lean(),
    Quiz.find({ course: course._id }).select('_id').lean(),
    LiveSession.find({ course: course._id }).select('attendees').lean(),
  ]);

  const assignmentIds = assignments.map((a) => a._id);
  const assignMaxMap = new Map(assignments.map((a) => [String(a._id), a.maxScore || 10]));
  const quizIds = quizzes.map((q) => q._id);

  const [submissions, quizAttempts] = await Promise.all([
    Submission.find({ assignment: { $in: assignmentIds } })
      .select('assignment student score isLate')
      .lean(),
    QuizAttempt.find({ quiz: { $in: quizIds } })
      .select('quiz student score')
      .lean(),
  ]);

  const assignStatsByStudent = new Map();
  for (const sub of submissions) {
    const sid = String(sub.student);
    const cur = assignStatsByStudent.get(sid) || {
      submittedCount: 0,
      lateCount: 0,
      gradedCount: 0,
      totalNorm10: 0,
    };
    cur.submittedCount += 1;
    if (sub.isLate) cur.lateCount += 1;
    if (sub.score !== null && sub.score !== undefined) {
      const maxS = assignMaxMap.get(String(sub.assignment)) || 10;
      cur.gradedCount += 1;
      cur.totalNorm10 += (Number(sub.score) / maxS) * 10;
    }
    assignStatsByStudent.set(sid, cur);
  }

  // Với mỗi Quiz, lấy điểm lần làm cao nhất của sinh viên
  const bestQuizMap = new Map(); // key `${sid}_${qid}` -> bestScore
  for (const att of quizAttempts) {
    const key = `${String(att.student)}_${String(att.quiz)}`;
    const prev = bestQuizMap.get(key) ?? -1;
    if (att.score > prev) {
      bestQuizMap.set(key, att.score);
    }
  }

  const quizStatsByStudent = new Map();
  for (const [key, bestScore] of bestQuizMap.entries()) {
    const [sid] = key.split('_');
    const cur = quizStatsByStudent.get(sid) || { completedQuizzes: 0, sumScore: 0 };
    cur.completedQuizzes += 1;
    cur.sumScore += bestScore;
    quizStatsByStudent.set(sid, cur);
  }

  // Thống kê số buổi học trực tiếp đã điểm danh
  const attendanceMap = new Map();
  for (const ls of liveSessions) {
    for (const att of ls.attendees || []) {
      const sid = String(att.student);
      attendanceMap.set(sid, (attendanceMap.get(sid) || 0) + 1);
    }
  }

  return enrollments
    .filter((e) => e.student)
    .map((e) => {
      const sid = String(e.student._id);
      const aSt = assignStatsByStudent.get(sid) || {
        submittedCount: 0,
        lateCount: 0,
        gradedCount: 0,
        totalNorm10: 0,
      };
      const qSt = quizStatsByStudent.get(sid) || { completedQuizzes: 0, sumScore: 0 };

      const attendanceScore10 = Number(((e.progressPercent || 0) / 10).toFixed(2));
      const averageScore =
        aSt.gradedCount > 0 ? Number((aSt.totalNorm10 / aSt.gradedCount).toFixed(2)) : null;
      const quizAverage =
        qSt.completedQuizzes > 0
          ? Number((qSt.sumScore / qSt.completedQuizzes).toFixed(2))
          : null;

      // Tính điểm tổng kết môn học có trọng số (Chuyên cần 20% + Quiz 30% + Bài tập 50%)
      let weightedSum = attendanceScore10 * 0.2;
      let weightTotal = 0.2;
      if (quizAverage !== null) {
        weightedSum += quizAverage * 0.3;
        weightTotal += 0.3;
      } else if (quizzes.length > 0) {
        weightTotal += 0.3;
      }
      if (averageScore !== null) {
        weightedSum += averageScore * 0.5;
        weightTotal += 0.5;
      } else if (assignments.length > 0) {
        weightTotal += 0.5;
      }

      const finalGrade =
        weightTotal > 0 ? Number((weightedSum / weightTotal).toFixed(2)) : attendanceScore10;

      const classification =
        finalGrade >= 8.5
          ? 'Xuất sắc'
          : finalGrade >= 7.0
          ? 'Giỏi'
          : finalGrade >= 5.5
          ? 'Khá'
          : finalGrade >= 4.0
          ? 'Đạt'
          : 'Cần cố gắng';

      return {
        _id: e._id,
        status: e.status || 'approved',
        student: e.student,
        enrolledAt: e.enrolledAt,
        progressPercent: e.progressPercent,
        completedMaterialsCount: (e.completedMaterials || []).length,
        totalMaterialsCount: course.materials.length,
        submittedAssignments: aSt.submittedCount,
        lateSubmissions: aSt.lateCount,
        totalAssignments: assignmentIds.length,
        averageScore,
        completedQuizzes: qSt.completedQuizzes,
        totalQuizzes: quizIds.length,
        quizAverage,
        liveAttended: attendanceMap.get(sid) || 0,
        totalLiveSessions: liveSessions.length,
        finalGrade,
        classification,
        certificateCode: e.certificateCode || '',
      };
    });
};

// @desc    Sinh viên ghi danh vào khóa học (hỗ trợ Mã tham gia lớp, Giới hạn sĩ số & Xét duyệt)
// @route   POST /api/enrollments/:courseId
// @access  Private (Student)
const enrollCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  if (!course.isPublished) {
    throw new ApiError(400, 'Khóa học này hiện không mở ghi danh.');
  }

  const existing = await Enrollment.findOne({
    student: req.user._id,
    course: course._id,
  });

  if (existing && existing.status === 'approved') {
    throw new ApiError(409, 'Bạn đã ghi danh vào khóa học này trước đó.');
  }
  if (existing && existing.status === 'pending') {
    throw new ApiError(409, 'Yêu cầu ghi danh của bạn đang chờ giảng viên phê duyệt.');
  }

  // Kiểm tra Mã tham gia lớp (nếu giảng viên đặt mã PIN)
  if (course.inviteCode) {
    const enteredCode = String(req.body.inviteCode || '')
      .trim()
      .toUpperCase();
    if (!enteredCode || enteredCode !== course.inviteCode) {
      throw new ApiError(
        403,
        'Lớp học yêu cầu Mã tham gia hợp lệ. Vui lòng nhập đúng mã lớp do giảng viên cung cấp.'
      );
    }
  }

  // Kiểm tra giới hạn sĩ số tối đa
  if (course.maxStudents > 0) {
    const currentApproved = await Enrollment.countDocuments({
      course: course._id,
      status: { $nin: ['pending', 'rejected'] },
    });
    if (currentApproved >= course.maxStudents) {
      throw new ApiError(
        400,
        `Lớp học đã đủ sĩ số tối đa (${course.maxStudents} sinh viên).`
      );
    }
  }

  const status = course.requiresApproval ? 'pending' : 'approved';

  let enrollment;
  if (existing && existing.status === 'rejected') {
    existing.status = status;
    existing.enrolledAt = new Date();
    await existing.save();
    enrollment = existing;
  } else {
    enrollment = await Enrollment.create({
      student: req.user._id,
      course: course._id,
      status,
      completedMaterials: [],
      progressPercent: 0,
    });
  }

  if (status === 'pending') {
    await notifyUsers({
      userIds: [course.teacher],
      title: `Yêu cầu xin vào lớp ${course.code}`,
      message: `Sinh viên ${req.user.fullName} vừa gửi yêu cầu tham gia lớp "${course.title}".`,
      type: 'system',
      link: `/teacher/courses/${course._id}`,
    });
  }

  res.status(201).json({
    success: true,
    message:
      status === 'pending'
        ? `Đã gửi yêu cầu ghi danh vào lớp "${course.title}". Vui lòng chờ giảng viên phê duyệt.`
        : `Ghi danh thành công vào khóa học "${course.title}".`,
    data: enrollment,
  });
});

// @desc    Giảng viên / Admin duyệt hoặc từ chối yêu cầu ghi danh của sinh viên
// @route   PATCH /api/enrollments/manage/:enrollmentId
// @access  Private (Teacher / Admin)
const updateEnrollmentApproval = asyncHandler(async (req, res) => {
  const { status } = req.body; // 'approved' | 'rejected'
  if (!['approved', 'rejected'].includes(status)) {
    throw new ApiError(400, 'Trạng thái duyệt không hợp lệ.');
  }

  const enrollment = await Enrollment.findById(req.params.enrollmentId).populate('course');
  if (!enrollment || !enrollment.course) {
    throw new ApiError(404, 'Không tìm thấy bản ghi ghi danh.');
  }

  const isOwner = String(enrollment.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xét duyệt ghi danh cho lớp học này.');
  }

  enrollment.status = status;
  await enrollment.save();

  await notifyUsers({
    userIds: [enrollment.student],
    title:
      status === 'approved'
        ? `Đã được duyệt vào lớp ${enrollment.course.code}`
        : `Yêu cầu tham gia lớp ${enrollment.course.code}`,
    message:
      status === 'approved'
        ? `Giảng viên đã chấp nhận yêu cầu ghi danh của bạn vào lớp "${enrollment.course.title}".`
        : `Yêu cầu tham gia lớp "${enrollment.course.title}" của bạn chưa được chấp thuận.`,
    type: 'system',
    link: status === 'approved' ? `/student/courses/${enrollment.course._id}` : `/courses/${enrollment.course._id}`,
  });

  res.json({
    success: true,
    message:
      status === 'approved'
        ? 'Đã phê duyệt sinh viên vào lớp học.'
        : 'Đã từ chối yêu cầu ghi danh.',
    data: enrollment,
  });
});

// @desc    Lấy danh sách các khóa học sinh viên đã ghi danh kèm tiến độ & chứng chỉ
// @route   GET /api/enrollments/my-courses
// @access  Private (Student)
const getMyEnrollments = asyncHandler(async (req, res) => {
  const enrollments = await Enrollment.find({
    student: req.user._id,
    status: { $ne: 'rejected' },
  })
    .populate({
      path: 'course',
      populate: [
        { path: 'category', select: 'name slug' },
        { path: 'teacher', select: 'fullName email avatar' },
      ],
    })
    .sort({ enrolledAt: -1 })
    .lean();

  const validEnrollments = enrollments.filter((e) => e.course);
  const courseIds = validEnrollments.map((e) => e.course._id);

  const [assignmentCounts, quizCounts] = await Promise.all([
    Assignment.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
    Quiz.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: '$course', count: { $sum: 1 } } },
    ]),
  ]);

  const assignMap = new Map(assignmentCounts.map((a) => [String(a._id), a.count]));
  const quizMap = new Map(quizCounts.map((q) => [String(q._id), q.count]));

  const data = validEnrollments.map((e) => ({
    ...e,
    course: {
      ...e.course,
      materialsCount: (e.course.materials || []).length,
      assignmentCount: assignMap.get(String(e.course._id)) || 0,
      quizCount: quizMap.get(String(e.course._id)) || 0,
    },
  }));

  res.json({
    success: true,
    data,
  });
});

// @desc    Sinh viên đánh dấu hoàn thành / chưa hoàn thành 1 học liệu (hỗ trợ Học tuần tự & Cấp chứng chỉ)
// @route   PATCH /api/enrollments/:courseId/progress
// @access  Private (Student)
const toggleMaterialProgress = asyncHandler(async (req, res) => {
  const { materialId } = req.body;
  if (!materialId) {
    throw new ApiError(400, 'Thiếu mã học liệu (materialId).');
  }

  const [course, enrollment] = await Promise.all([
    Course.findById(req.params.courseId),
    Enrollment.findOne({
      student: req.user._id,
      course: req.params.courseId,
      status: { $nin: ['pending', 'rejected'] },
    }),
  ]);

  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }
  if (!enrollment) {
    throw new ApiError(403, 'Bạn cần được duyệt ghi danh vào khóa học trước khi cập nhật tiến độ.');
  }

  const sortedMaterials = [...course.materials].sort((a, b) => (a.order || 0) - (b.order || 0));
  const matIdx = sortedMaterials.findIndex((m) => String(m._id) === String(materialId));
  if (matIdx === -1) {
    throw new ApiError(404, 'Không tìm thấy học liệu trong khóa học này.');
  }

  const existingIdx = enrollment.completedMaterials.findIndex(
    (id) => String(id) === String(materialId)
  );

  // Kiểm tra điều kiện học tuần tự (Sequential Learning) khi sinh viên muốn đánh dấu hoàn thành bài mới
  if (existingIdx < 0 && course.sequentialLearning && matIdx > 0) {
    const prevMaterial = sortedMaterials[matIdx - 1];
    const prevDone = enrollment.completedMaterials.some(
      (id) => String(id) === String(prevMaterial._id)
    );
    if (!prevDone) {
      throw new ApiError(
        400,
        `Lớp học áp dụng lộ trình tuần tự: Vui lòng hoàn thành bài trước ("${prevMaterial.title}") trước khi đánh dấu bài này.`
      );
    }
  }

  if (existingIdx >= 0) {
    enrollment.completedMaterials.splice(existingIdx, 1);
  } else {
    enrollment.completedMaterials.push(materialId);
  }

  const total = course.materials.length;
  enrollment.progressPercent =
    total === 0
      ? 0
      : Math.min(100, Math.round((enrollment.completedMaterials.length / total) * 100));

  let issuedNewCert = false;
  if (enrollment.progressPercent === 100 && !enrollment.certificateCode) {
    enrollment.certificateCode = buildCertificateCode(course.code);
    enrollment.certificateIssuedAt = new Date();
    issuedNewCert = true;
  }

  await enrollment.save();

  if (issuedNewCert) {
    await notifyUsers({
      userIds: [req.user._id],
      title: `Chúc mừng hoàn thành khóa học ${course.code}!`,
      message: `Bạn đã hoàn thành 100% học liệu lớp "${course.title}" và được cấp Chứng chỉ điện tử (${enrollment.certificateCode}).`,
      type: 'grade',
      link: `/student/courses/${course._id}`,
    });
  }

  res.json({
    success: true,
    message: issuedNewCert
      ? 'Chúc mừng! Bạn đã hoàn thành 100% khóa học và nhận Chứng chỉ hoàn thành!'
      : 'Đã cập nhật tiến độ học tập.',
    data: enrollment,
  });
});

// @desc    Sinh viên lưu ghi chú cá nhân cho bài học (kèm mốc thời gian Video)
// @route   POST /api/enrollments/:courseId/notes
// @access  Private (Student)
const addMaterialNote = asyncHandler(async (req, res) => {
  const { materialId, content, videoTimestamp } = req.body;
  if (!materialId || !content || !content.trim()) {
    throw new ApiError(400, 'Vui lòng nhập nội dung ghi chú cho bài học.');
  }

  const enrollment = await Enrollment.findOne({
    student: req.user._id,
    course: req.params.courseId,
    status: { $nin: ['pending', 'rejected'] },
  });

  if (!enrollment) {
    throw new ApiError(403, 'Bạn chưa tham gia khóa học này.');
  }

  enrollment.notes.push({
    materialId,
    content: content.trim(),
    videoTimestamp: videoTimestamp ? String(videoTimestamp).trim() : '',
  });
  await enrollment.save();

  res.status(201).json({
    success: true,
    message: 'Đã lưu ghi chú bài học.',
    data: enrollment.notes,
  });
});

// @desc    Sinh viên xóa ghi chú cá nhân
// @route   DELETE /api/enrollments/:courseId/notes/:noteId
// @access  Private (Student)
const deleteMaterialNote = asyncHandler(async (req, res) => {
  const enrollment = await Enrollment.findOne({
    student: req.user._id,
    course: req.params.courseId,
  });
  if (!enrollment) {
    throw new ApiError(404, 'Không tìm thấy thông tin ghi danh.');
  }

  enrollment.notes = enrollment.notes.filter(
    (n) => String(n._id) !== String(req.params.noteId)
  );
  await enrollment.save();

  res.json({
    success: true,
    message: 'Đã xóa ghi chú.',
    data: enrollment.notes,
  });
});

// @desc    Tải Chứng chỉ hoàn thành khóa học (PDF)
// @route   GET /api/enrollments/:courseId/certificate
// @access  Private (Student)
const downloadCertificate = asyncHandler(async (req, res) => {
  const [course, enrollment] = await Promise.all([
    Course.findById(req.params.courseId).populate('teacher', 'fullName'),
    Enrollment.findOne({ student: req.user._id, course: req.params.courseId }),
  ]);

  if (!course || !enrollment) {
    throw new ApiError(404, 'Không tìm thấy dữ liệu khóa học hoặc ghi danh.');
  }

  if (enrollment.progressPercent < 100) {
    throw new ApiError(
      400,
      'Bạn cần hoàn thành 100% bài giảng trong khóa học để được cấp chứng chỉ.'
    );
  }

  if (!enrollment.certificateCode) {
    enrollment.certificateCode = buildCertificateCode(course.code);
    enrollment.certificateIssuedAt = new Date();
    await enrollment.save();
  }

  const gradeRows = await computeGradebookForCourse(course);
  const myRow = gradeRows.find((r) => String(r.student._id) === String(req.user._id));

  const issuedDate = (enrollment.certificateIssuedAt || new Date()).toLocaleDateString('vi-VN');
  const pdfBuffer = generateCertificatePdfBuffer({
    certificateCode: enrollment.certificateCode,
    studentName: req.user.fullName,
    courseTitle: course.title,
    courseCode: course.code,
    teacherName: course.teacher?.fullName || 'Giang vien EduClass',
    issuedDate,
    finalScore: myRow?.finalGrade ?? null,
    verifyUrl: `/api/enrollments/verify-certificate/${enrollment.certificateCode}`,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Chung-chi-${course.code}-${enrollment.certificateCode}.pdf"`
  );
  res.send(pdfBuffer);
});

// @desc    Tra cứu xác thực Chứng chỉ công khai theo mã
// @route   GET /api/enrollments/verify-certificate/:code
// @access  Public
const verifyCertificate = asyncHandler(async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const enrollment = await Enrollment.findOne({ certificateCode: code })
    .populate('student', 'fullName email')
    .populate({
      path: 'course',
      select: 'title code teacher',
      populate: { path: 'teacher', select: 'fullName' },
    })
    .lean();

  if (!enrollment || !enrollment.course) {
    throw new ApiError(404, 'Mã chứng chỉ không tồn tại hoặc không hợp lệ.');
  }

  res.json({
    success: true,
    data: {
      valid: true,
      certificateCode: enrollment.certificateCode,
      issuedAt: enrollment.certificateIssuedAt || enrollment.updatedAt,
      studentName: enrollment.student?.fullName,
      courseTitle: enrollment.course.title,
      courseCode: enrollment.course.code,
      teacherName: enrollment.course.teacher?.fullName,
      progressPercent: enrollment.progressPercent,
    },
  });
});

// @desc    Giảng viên / Admin xem danh sách sinh viên & Sổ điểm tổng hợp của lớp
// @route   GET /api/courses/:courseId/students
// @access  Private (Owner Teacher / Admin)
const getCourseStudents = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xem danh sách sinh viên của lớp này.');
  }

  const data = await computeGradebookForCourse(course);

  res.json({
    success: true,
    data,
  });
});

// @desc    Xuất Sổ điểm tổng hợp lớp học ra tệp CSV chuẩn UTF-8 BOM (mở trực tiếp bằng Microsoft Excel)
// @route   GET /api/courses/:courseId/gradebook/export
// @access  Private (Owner Teacher / Admin)
const exportCourseGradebookCsv = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xuất bảng điểm của lớp học này.');
  }

  const rows = await computeGradebookForCourse(course);
  const approvedRows = rows.filter((r) => r.status !== 'rejected');

  const escapeCsv = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headers = [
    'STT',
    'Họ và tên Sinh viên',
    'Email',
    'Trạng thái ghi danh',
    'Tiến độ học liệu (%)',
    'Điểm danh Live',
    'Bài tập đã nộp',
    'Điểm TB Bài tập',
    'Quiz đã làm',
    'Điểm TB Quiz',
    'Điểm Tổng kết (Hệ 10)',
    'Xếp loại',
    'Mã chứng chỉ',
  ];

  const lines = [headers.map(escapeCsv).join(',')];
  approvedRows.forEach((r, idx) => {
    lines.push(
      [
        idx + 1,
        r.student?.fullName || '',
        r.student?.email || '',
        r.status === 'pending' ? 'Chờ duyệt' : 'Chính thức',
        r.progressPercent,
        `${r.liveAttended}/${r.totalLiveSessions}`,
        `${r.submittedAssignments}/${r.totalAssignments}`,
        r.averageScore ?? 'Chưa chấm',
        `${r.completedQuizzes}/${r.totalQuizzes}`,
        r.quizAverage ?? 'Chưa làm',
        r.finalGrade,
        r.classification,
        r.certificateCode || '—',
      ]
        .map(escapeCsv)
        .join(',')
    );
  });

  const csvWithBom = `\uFEFF${lines.join('\r\n')}`;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="So-diem-${course.code}.csv"`
  );
  res.send(csvWithBom);
});

module.exports = {
  enrollCourse,
  updateEnrollmentApproval,
  getMyEnrollments,
  toggleMaterialProgress,
  addMaterialNote,
  deleteMaterialNote,
  downloadCertificate,
  verifyCertificate,
  getCourseStudents,
  exportCourseGradebookCsv,
};
