const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUsers } = require('../utils/notificationService');
const { logAudit } = require('../utils/auditLogger');
const { analyzeSubmissionsSimilarity } = require('../utils/aiService');

// @desc    Danh sách bài tập của khóa học (kèm bài nộp của sinh viên hoặc thống kê nộp bài cho giảng viên)
// @route   GET /api/courses/:courseId/assignments
// @access  Private (Enrolled Student / Owner Teacher / Admin)
const getCourseAssignments = asyncHandler(async (req, res) => {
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
      throw new ApiError(403, 'Bạn cần ghi danh vào khóa học để xem danh sách bài tập.');
    }
  } else if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'Bạn không có quyền truy cập bài tập của khóa học này.');
  }

  const assignments = await Assignment.find({ course: course._id })
    .sort({ dueDate: 1, createdAt: -1 })
    .lean();

  const assignmentIds = assignments.map((a) => a._id);

  if (req.user.role === 'student') {
    const mySubmissions = await Submission.find({
      assignment: { $in: assignmentIds },
      student: req.user._id,
    }).lean();
    const subMap = new Map(mySubmissions.map((s) => [String(s.assignment), s]));

    const data = assignments.map((a) => ({
      ...a,
      mySubmission: subMap.get(String(a._id)) || null,
    }));

    return res.json({ success: true, data });
  }

  const [subStats, studentCount] = await Promise.all([
    Submission.aggregate([
      { $match: { assignment: { $in: assignmentIds } } },
      {
        $group: {
          _id: '$assignment',
          submissionCount: { $sum: 1 },
          lateCount: { $sum: { $cond: ['$isLate', 1, 0] } },
          gradedCount: {
            $sum: { $cond: [{ $ne: ['$score', null] }, 1, 0] },
          },
        },
      },
    ]),
    Enrollment.countDocuments({ course: course._id, status: { $nin: ['pending', 'rejected'] } }),
  ]);

  const statMap = new Map(subStats.map((s) => [String(s._id), s]));

  const data = assignments.map((a) => {
    const st = statMap.get(String(a._id)) || {
      submissionCount: 0,
      lateCount: 0,
      gradedCount: 0,
    };
    return {
      ...a,
      submissionCount: st.submissionCount,
      lateCount: st.lateCount,
      gradedCount: st.gradedCount,
      totalStudents: studentCount,
    };
  });

  res.json({ success: true, data });
});

// @desc    Giảng viên tạo bài tập mới trong khóa học
// @route   POST /api/courses/:courseId/assignments
// @access  Private (Owner Teacher / Admin)
const createAssignment = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn chỉ có thể tạo bài tập cho khóa học do mình phụ trách.');
  }

  const { title, description, dueDate, maxScore, allowLateSubmission, latePenaltyPercent } =
    req.body;
  if (!title || !description || !dueDate) {
    throw new ApiError(400, 'Vui lòng nhập đầy đủ tiêu đề, mô tả và hạn nộp bài tập.');
  }

  let attachmentUrl = '';
  let attachmentName = '';
  if (req.file) {
    attachmentUrl = `/uploads/${req.file.filename}`;
    attachmentName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
  }

  const allowLate =
    allowLateSubmission === undefined
      ? true
      : allowLateSubmission === 'true' || allowLateSubmission === true;

  const assignment = await Assignment.create({
    course: course._id,
    title,
    description,
    dueDate,
    maxScore: maxScore ? Number(maxScore) : 10,
    allowLateSubmission: allowLate,
    latePenaltyPercent:
      latePenaltyPercent !== undefined ? Math.max(0, Math.min(100, Number(latePenaltyPercent))) : 10,
    attachmentUrl,
    attachmentName,
  });

  const enrolledStudents = await Enrollment.find({
    course: course._id,
    status: { $nin: ['pending', 'rejected'] },
  })
    .select('student')
    .lean();

  await notifyUsers({
    userIds: enrolledStudents.map((e) => e.student),
    title: `Bài tập mới trong lớp ${course.code}`,
    message: `Giảng viên vừa giao bài tập "${assignment.title}" (Hạn nộp: ${new Date(
      assignment.dueDate
    ).toLocaleString('vi-VN')}).`,
    type: 'assignment',
    link: `/student/courses/${course._id}`,
    sendEmail: true,
  });

  res.status(201).json({
    success: true,
    message: 'Đã tạo bài tập mới thành công.',
    data: assignment,
  });
});

// @desc    Cập nhật bài tập
// @route   PUT /api/assignments/:id
// @access  Private (Owner Teacher / Admin)
const updateAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id).populate('course');
  if (!assignment) {
    throw new ApiError(404, 'Không tìm thấy bài tập.');
  }

  const isOwner = String(assignment.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền chỉnh sửa bài tập này.');
  }

  const { title, description, dueDate, maxScore, allowLateSubmission, latePenaltyPercent } =
    req.body;
  if (title !== undefined) assignment.title = title;
  if (description !== undefined) assignment.description = description;
  if (dueDate !== undefined) assignment.dueDate = dueDate;
  if (maxScore !== undefined) assignment.maxScore = Number(maxScore);
  if (allowLateSubmission !== undefined) {
    assignment.allowLateSubmission =
      allowLateSubmission === 'true' || allowLateSubmission === true;
  }
  if (latePenaltyPercent !== undefined) {
    assignment.latePenaltyPercent = Math.max(0, Math.min(100, Number(latePenaltyPercent)));
  }

  if (req.file) {
    assignment.attachmentUrl = `/uploads/${req.file.filename}`;
    assignment.attachmentName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
  }

  await assignment.save();

  res.json({
    success: true,
    message: 'Cập nhật bài tập thành công.',
    data: assignment,
  });
});

// @desc    Xóa bài tập và các bài nộp liên quan
// @route   DELETE /api/assignments/:id
// @access  Private (Owner Teacher / Admin)
const deleteAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id).populate('course');
  if (!assignment) {
    throw new ApiError(404, 'Không tìm thấy bài tập.');
  }

  const isOwner = String(assignment.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xóa bài tập này.');
  }

  await Promise.all([
    Submission.deleteMany({ assignment: assignment._id }),
    assignment.deleteOne(),
  ]);

  res.json({
    success: true,
    message: 'Đã xóa bài tập thành công.',
  });
});

// @desc    Sinh viên nộp hoặc cập nhật bài làm (Kiểm soát hạn nộp & Lưu lịch sử nộp bài)
// @route   POST /api/assignments/:id/submit
// @access  Private (Student)
const submitAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id).populate('course', 'title code teacher');
  if (!assignment) {
    throw new ApiError(404, 'Không tìm thấy bài tập.');
  }

  const enrolled = await Enrollment.exists({
    student: req.user._id,
    course: assignment.course._id,
    status: { $nin: ['pending', 'rejected'] },
  });
  if (!enrolled) {
    throw new ApiError(403, 'Bạn phải ghi danh vào khóa học mới có thể nộp bài tập này.');
  }

  const now = new Date();
  const isPastDue = assignment.dueDate && now > new Date(assignment.dueDate);

  if (isPastDue && assignment.allowLateSubmission === false) {
    throw new ApiError(
      400,
      'Đã quá thời hạn nộp bài và giảng viên đã khóa nhận bài nộp muộn cho bài tập này.'
    );
  }

  const textContent = req.body.textContent ? req.body.textContent.trim() : '';
  const hasFile = Boolean(req.file);

  let submission = await Submission.findOne({
    assignment: assignment._id,
    student: req.user._id,
  });

  if (submission && submission.score !== null) {
    throw new ApiError(
      400,
      'Bài tập này đã được giảng viên chấm điểm nên không thể chỉnh sửa hoặc nộp lại.'
    );
  }

  if (!textContent && !hasFile && (!submission || !submission.fileUrl)) {
    throw new ApiError(
      400,
      'Vui lòng nhập nội dung bài làm hoặc đính kèm tệp bài nộp.'
    );
  }

  let fileUrl = submission ? submission.fileUrl : '';
  let fileName = submission ? submission.fileName : '';

  if (req.file) {
    fileUrl = `/uploads/${req.file.filename}`;
    fileName = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
  }

  if (submission) {
    // Đẩy bản nộp trước đó vào lịch sử nộp bài
    submission.submissionHistory.push({
      textContent: submission.textContent,
      fileUrl: submission.fileUrl,
      fileName: submission.fileName,
      submittedAt: submission.submittedAt,
      isLate: Boolean(submission.isLate),
    });

    submission.textContent = textContent;
    submission.fileUrl = fileUrl;
    submission.fileName = fileName;
    submission.isLate = Boolean(isPastDue);
    submission.submittedAt = now;
    await submission.save();
  } else {
    submission = await Submission.create({
      assignment: assignment._id,
      student: req.user._id,
      textContent,
      fileUrl,
      fileName,
      isLate: Boolean(isPastDue),
      submittedAt: now,
      submissionHistory: [],
    });
  }

  await notifyUsers({
    userIds: [assignment.course.teacher],
    title: `Bài nộp mới: ${assignment.title}`,
    message: `${req.user.fullName} vừa nộp bài tập trong lớp ${assignment.course.code}${
      isPastDue ? ' (Nộp muộn)' : ''
    }.`,
    type: 'assignment',
    link: `/teacher/courses/${assignment.course._id}`,
  });

  res.status(201).json({
    success: true,
    message: isPastDue
      ? `Đã ghi nhận bài nộp muộn (Áp dụng chính sách trừ ${assignment.latePenaltyPercent || 0}% điểm nộp trễ).`
      : 'Nộp bài tập thành công.',
    data: submission,
  });
});

// @desc    Sinh viên xem bài nộp và điểm số của mình
// @route   GET /api/assignments/:id/my-submission
// @access  Private (Student)
const getMySubmission = asyncHandler(async (req, res) => {
  const submission = await Submission.findOne({
    assignment: req.params.id,
    student: req.user._id,
  }).populate('assignment', 'title dueDate maxScore allowLateSubmission latePenaltyPercent');

  res.json({
    success: true,
    data: submission,
  });
});

// @desc    Giảng viên xem toàn bộ danh sách bài nộp của một bài tập
// @route   GET /api/assignments/:id/submissions
// @access  Private (Owner Teacher / Admin)
const getAssignmentSubmissions = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id).populate(
    'course',
    'title code teacher'
  );
  if (!assignment) {
    throw new ApiError(404, 'Không tìm thấy bài tập.');
  }

  const isOwner = String(assignment.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xem bài nộp của bài tập này.');
  }

  const submissions = await Submission.find({ assignment: assignment._id })
    .populate('student', 'fullName email avatar')
    .sort({ submittedAt: -1 })
    .lean();

  res.json({
    success: true,
    data: {
      assignment,
      submissions,
    },
  });
});

// @desc    Giảng viên kiểm tra mức độ trùng lặp nội dung giữa các bài nộp
// @route   GET /api/assignments/:id/similarity
// @access  Private (Owner Teacher / Admin)
const checkAssignmentSimilarity = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id).populate('course', 'teacher title');
  if (!assignment) {
    throw new ApiError(404, 'Không tìm thấy bài tập.');
  }

  const isOwner = String(assignment.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền kiểm tra bài nộp của bài tập này.');
  }

  const submissions = await Submission.find({ assignment: assignment._id })
    .populate('student', 'fullName email')
    .lean();

  const pairs = analyzeSubmissionsSimilarity(submissions);

  res.json({
    success: true,
    data: {
      totalChecked: submissions.length,
      pairs,
    },
  });
});

// @desc    Giảng viên chấm điểm và nhận xét bài nộp (tự động hỗ trợ trừ % phạt nộp muộn)
// @route   PATCH /api/submissions/:id/grade
// @access  Private (Owner Teacher / Admin)
const gradeSubmission = asyncHandler(async (req, res) => {
  const submission = await Submission.findById(req.params.id)
    .populate({
      path: 'assignment',
      populate: { path: 'course', select: 'title code teacher' },
    })
    .populate('student', 'fullName email');

  if (!submission) {
    throw new ApiError(404, 'Không tìm thấy bài nộp của sinh viên.');
  }

  const isOwner = String(submission.assignment.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền chấm điểm bài nộp này.');
  }

  const { score, feedback, applyLatePenalty } = req.body;
  if (score === undefined || score === null || score === '' || Number.isNaN(Number(score))) {
    throw new ApiError(400, 'Vui lòng nhập điểm số hợp lệ.');
  }

  const rawNumericScore = Number(score);
  const maxScore = submission.assignment.maxScore || 10;

  if (rawNumericScore < 0 || rawNumericScore > maxScore) {
    throw new ApiError(400, `Điểm số phải nằm trong khoảng từ 0 đến ${maxScore}.`);
  }

  let finalScore = rawNumericScore;
  let penaltyPercent = 0;

  if (submission.isLate && applyLatePenalty) {
    penaltyPercent = submission.assignment.latePenaltyPercent || 0;
    finalScore = Number((rawNumericScore * (1 - penaltyPercent / 100)).toFixed(2));
  }

  submission.rawScore = rawNumericScore;
  submission.latePenaltyApplied = penaltyPercent;
  submission.score = finalScore;
  submission.feedback = feedback !== undefined ? feedback.trim() : submission.feedback;
  submission.gradedAt = new Date();
  await submission.save();

  await notifyUsers({
    userIds: [submission.student._id],
    title: `Đã có điểm: ${submission.assignment.title}`,
    message: `Bài nộp của bạn trong lớp ${submission.assignment.course.code} đạt ${finalScore}/${maxScore} điểm.`,
    type: 'grade',
    link: `/student/courses/${submission.assignment.course._id}`,
    sendEmail: true,
  });

  await logAudit({
    actor: req.user,
    action: 'SUBMISSION_GRADE',
    targetType: 'Submission',
    targetName: `${submission.student.fullName} - ${submission.assignment.title}`,
    details: `Chấm điểm ${finalScore}/${maxScore}${
      penaltyPercent > 0 ? ` (trừ ${penaltyPercent}% nộp trễ)` : ''
    }`,
  });

  res.json({
    success: true,
    message: `Đã chấm điểm (${finalScore}/${maxScore}) cho sinh viên ${submission.student.fullName}.`,
    data: submission,
  });
});

module.exports = {
  getCourseAssignments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  submitAssignment,
  getMySubmission,
  getAssignmentSubmissions,
  checkAssignmentSimilarity,
  gradeSubmission,
};
