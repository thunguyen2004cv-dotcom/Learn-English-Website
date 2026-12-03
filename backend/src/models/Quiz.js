const mongoose = require('mongoose');

const quizQuestionSchema = new mongoose.Schema(
  {
    questionText: {
      type: String,
      required: [true, 'Nội dung câu hỏi không được để trống.'],
      trim: true,
    },
    options: {
      type: [String],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 6,
        message: 'Mỗi câu hỏi cần từ 2 đến 6 phương án lựa chọn.',
      },
    },
    correctOptionIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    explanation: {
      type: String,
      default: '',
      trim: true,
    },
    points: {
      type: Number,
      default: 1,
      min: 0.25,
    },
  },
  { _id: true }
);

const quizSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tiêu đề bài kiểm tra trắc nghiệm.'],
      trim: true,
      maxlength: [150, 'Tiêu đề tối đa 150 ký tự.'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    durationMinutes: {
      type: Number,
      default: 15,
      min: 1,
      max: 180,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    maxAttempts: {
      type: Number,
      default: 3,
      min: 1,
      max: 20,
    },
    shuffleQuestions: {
      type: Boolean,
      default: true,
    },
    passingScore: {
      type: Number,
      default: 5,
      min: 0,
      max: 10,
    },
    questions: {
      type: [quizQuestionSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1,
        message: 'Bài trắc nghiệm phải có ít nhất 1 câu hỏi.',
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Quiz', quizSchema);
