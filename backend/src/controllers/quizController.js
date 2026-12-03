const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUsers } = require('../utils/notificationService');
const { logAudit } = require('../utils/auditLogger');

// @desc    Lấy danh sách đề trắc nghiệm trong khóa học
// @route   GET /api/courses/:courseId/quizzes
// @access  Private
const getCourseQuizzes = asyncHandler(async (req, res) => {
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
      throw new ApiError(403, 'Bạn cần tham gia khóa học để làm bài kiểm tra trắc nghiệm.');
    }
  } else if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'Bạn không có quyền truy cập đề trắc nghiệm của lớp này.');
  }

  const quizzes = await Quiz.find({ course: course._id }).sort({ createdAt: -1 }).lean();
  const quizIds = quizzes.map((q) => q._id);

  if (req.user.role === 'student') {
    const myAttempts = await QuizAttempt.find({
      quiz: { $in: quizIds },
      student: req.user._id,
    })
      .sort({ submittedAt: -1 })
      .lean();

    const attemptsByQuiz = new Map();
    for (const att of myAttempts) {
      const k = String(att.quiz);
      const list = attemptsByQuiz.get(k) || [];
      list.push(att);
      attemptsByQuiz.set(k, list);
    }

    const sanitized = quizzes.map((q) => {
      const myList = attemptsByQuiz.get(String(q._id)) || [];
      const bestScore =
        myList.length > 0 ? Math.max(...myList.map((a) => a.score)) : null;

      // Ẩn đáp án đúng đối với đề thi gửi xuống trình duyệt khi chưa nộp
      const questionsForStudent = (q.questions || []).map((ques) => ({
        _id: ques._id,
        questionText: ques.questionText,
        options: ques.options,
        points: ques.points,
      }));

      if (q.shuffleQuestions) {
        questionsForStudent.sort(() => Math.random() - 0.5);
      }

      return {
        ...q,
        questions: questionsForStudent,
        attemptsUsed: myList.length,
        bestScore,
        myAttempts: myList,
      };
    });

    return res.json({ success: true, data: sanitized });
  }

  // Cho Giảng viên / Admin: Kèm thống kê lượt làm bài & điểm trung bình
  const attemptStats = await QuizAttempt.aggregate([
    { $match: { quiz: { $in: quizIds } } },
    {
      $group: {
        _id: '$quiz',
        totalAttempts: { $sum: 1 },
        avgScore: { $avg: '$score' },
        passCount: { $sum: { $cond: ['$passed', 1, 0] } },
      },
    },
  ]);
  const statMap = new Map(attemptStats.map((s) => [String(s._id), s]));

  const data = quizzes.map((q) => {
    const st = statMap.get(String(q._id)) || { totalAttempts: 0, avgScore: null, passCount: 0 };
    return {
      ...q,
      totalAttempts: st.totalAttempts,
      avgScore: st.avgScore !== null ? Number(st.avgScore.toFixed(2)) : null,
      passCount: st.passCount,
    };
  });

  res.json({ success: true, data });
});

// @desc    Giảng viên tạo bài trắc nghiệm mới
// @route   POST /api/courses/:courseId/quizzes
// @access  Private (Owner Teacher / Admin)
const createQuiz = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.courseId);
  if (!course) {
    throw new ApiError(404, 'Không tìm thấy khóa học.');
  }

  const isOwner = String(course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn chỉ có thể tạo đề trắc nghiệm cho khóa học của mình.');
  }

  const {
    title,
    description,
    durationMinutes,
    dueDate,
    maxAttempts,
    shuffleQuestions,
    passingScore,
    questions,
  } = req.body;

  if (!title || !Array.isArray(questions) || questions.length === 0) {
    throw new ApiError(400, 'Vui lòng nhập tiêu đề và ít nhất 1 câu hỏi trắc nghiệm.');
  }

  const normalizedQuestions = questions.map((q, idx) => {
    const opts = (q.options || []).map((o) => String(o).trim()).filter(Boolean);
    if (!q.questionText || opts.length < 2) {
      throw new ApiError(400, `Câu hỏi số ${idx + 1} chưa đủ nội dung hoặc phương án lựa chọn.`);
    }
    const correctIdx = Number(q.correctOptionIndex ?? 0);
    if (correctIdx < 0 || correctIdx >= opts.length) {
      throw new ApiError(400, `Đáp án đúng của câu hỏi số ${idx + 1} không hợp lệ.`);
    }
    return {
      questionText: String(q.questionText).trim(),
      options: opts,
      correctOptionIndex: correctIdx,
      explanation: q.explanation ? String(q.explanation).trim() : '',
      points: Number(q.points) > 0 ? Number(q.points) : 1,
    };
  });

  const quiz = await Quiz.create({
    course: course._id,
    title: title.trim(),
    description: description || '',
    durationMinutes: Number(durationMinutes) || 15,
    dueDate: dueDate || null,
    maxAttempts: Number(maxAttempts) || 3,
    shuffleQuestions: shuffleQuestions !== undefined ? Boolean(shuffleQuestions) : true,
    passingScore: passingScore !== undefined ? Number(passingScore) : 5,
    questions: normalizedQuestions,
  });

  const enrolledStudents = await Enrollment.find({
    course: course._id,
    status: { $nin: ['pending', 'rejected'] },
  })
    .select('student')
    .lean();

  await notifyUsers({
    userIds: enrolledStudents.map((e) => e.student),
    title: `Bài Trắc nghiệm mới trong lớp ${course.code}`,
    message: `Giảng viên vừa mở đề trắc nghiệm "${quiz.title}" (${quiz.durationMinutes} phút).`,
    type: 'quiz',
    link: `/student/courses/${course._id}`,
    sendEmail: true,
  });

  await logAudit({
    actor: req.user,
    action: 'QUIZ_CREATE',
    targetType: 'Quiz',
    targetName: `[${course.code}] ${quiz.title}`,
    details: `${normalizedQuestions.length} câu hỏi (${quiz.durationMinutes} phút)`,
  });

  res.status(201).json({
    success: true,
    message: 'Đã tạo bài kiểm tra trắc nghiệm thành công.',
    data: quiz,
  });
});

// @desc    Xóa bài trắc nghiệm
// @route   DELETE /api/quizzes/:id
// @access  Private (Owner Teacher / Admin)
const deleteQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id).populate('course');
  if (!quiz) {
    throw new ApiError(404, 'Không tìm thấy bài trắc nghiệm.');
  }

  const isOwner = String(quiz.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xóa bài trắc nghiệm này.');
  }

  await Promise.all([
    QuizAttempt.deleteMany({ quiz: quiz._id }),
    quiz.deleteOne(),
  ]);

  res.json({
    success: true,
    message: 'Đã xóa bài trắc nghiệm và lịch sử làm bài.',
  });
});

// @desc    Sinh viên nộp bài làm Trắc nghiệm & Tự động chấm điểm tức thì
// @route   POST /api/quizzes/:id/attempt
// @access  Private (Student)
const submitQuizAttempt = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new ApiError(404, 'Không tìm thấy bài trắc nghiệm.');
  }

  const enrolled = await Enrollment.exists({
    student: req.user._id,
    course: quiz.course,
    status: { $nin: ['pending', 'rejected'] },
  });
  if (!enrolled) {
    throw new ApiError(403, 'Bạn cần ghi danh vào khóa học để làm bài trắc nghiệm này.');
  }

  if (quiz.dueDate && new Date() > new Date(quiz.dueDate)) {
    throw new ApiError(400, 'Đề trắc nghiệm này đã hết hạn làm bài.');
  }

  const usedAttempts = await QuizAttempt.countDocuments({
    quiz: quiz._id,
    student: req.user._id,
  });

  if (usedAttempts >= quiz.maxAttempts) {
    throw new ApiError(
      400,
      `Bạn đã sử dụng hết số lượt làm bài tối đa (${quiz.maxAttempts} lần).`
    );
  }

  const submittedAnswers = req.body.answers || {}; // Object { [questionId]: selectedIndex } hoặc Array
  const answerMap = new Map();

  if (Array.isArray(submittedAnswers)) {
    submittedAnswers.forEach((a) => {
      answerMap.set(String(a.questionId), Number(a.selectedOptionIndex));
    });
  } else if (typeof submittedAnswers === 'object') {
    Object.entries(submittedAnswers).forEach(([qId, optIdx]) => {
      answerMap.set(String(qId), Number(optIdx));
    });
  }

  let earnedPoints = 0;
  let totalPoints = 0;
  let correctCount = 0;

  const evaluatedAnswers = [];
  const reviewDetails = [];

  for (const q of quiz.questions) {
    const qPoints = q.points || 1;
    totalPoints += qPoints;
    const selected = answerMap.has(String(q._id)) ? answerMap.get(String(q._id)) : -1;
    const isCorrect = selected === q.correctOptionIndex;

    if (isCorrect) {
      earnedPoints += qPoints;
      correctCount += 1;
    }

    evaluatedAnswers.push({
      questionId: q._id,
      selectedOptionIndex: selected,
      isCorrect,
    });

    reviewDetails.push({
      questionId: q._id,
      questionText: q.questionText,
      options: q.options,
      selectedOptionIndex: selected,
      correctOptionIndex: q.correctOptionIndex,
      isCorrect,
      explanation: q.explanation,
    });
  }

  const score10 =
    totalPoints > 0 ? Number(((earnedPoints / totalPoints) * 10).toFixed(2)) : 0;
  const passed = score10 >= (quiz.passingScore || 5);

  const attempt = await QuizAttempt.create({
    quiz: quiz._id,
    course: quiz.course,
    student: req.user._id,
    answers: evaluatedAnswers,
    score: score10,
    correctCount,
    totalQuestions: quiz.questions.length,
    passed,
    durationSeconds: Math.max(0, Number(req.body.durationSeconds) || 0),
    submittedAt: new Date(),
  });

  res.status(201).json({
    success: true,
    message: `Hoàn thành bài trắc nghiệm! Điểm số: ${score10}/10 (${correctCount}/${quiz.questions.length} câu đúng).`,
    data: {
      attempt,
      reviewDetails,
    },
  });
});

// @desc    Giảng viên xem kết quả làm bài trắc nghiệm của sinh viên trong lớp
// @route   GET /api/quizzes/:id/attempts
// @access  Private (Owner Teacher / Admin)
const getQuizAttemptsForTeacher = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id).populate('course', 'teacher title code');
  if (!quiz) {
    throw new ApiError(404, 'Không tìm thấy bài trắc nghiệm.');
  }

  const isOwner = String(quiz.course.teacher) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'Bạn không có quyền xem kết quả của bài trắc nghiệm này.');
  }

  const attempts = await QuizAttempt.find({ quiz: quiz._id })
    .populate('student', 'fullName email')
    .sort({ score: -1, submittedAt: -1 })
    .lean();

  res.json({
    success: true,
    data: attempts,
  });
});

module.exports = {
  getCourseQuizzes,
  createQuiz,
  deleteQuiz,
  submitQuizAttempt,
  getQuizAttemptsForTeacher,
};
