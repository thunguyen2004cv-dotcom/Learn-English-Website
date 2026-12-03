const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tiêu đề bài tập.'],
      trim: true,
      maxlength: [150, 'Tiêu đề bài tập tối đa 150 ký tự.'],
    },
    description: {
      type: String,
      required: [true, 'Vui lòng nhập nội dung yêu cầu bài tập.'],
      trim: true,
    },
    attachmentUrl: {
      type: String,
      default: '',
    },
    attachmentName: {
      type: String,
      default: '',
    },
    dueDate: {
      type: Date,
      required: [true, 'Vui lòng chọn hạn nộp bài tập.'],
    },
    maxScore: {
      type: Number,
      default: 10,
      min: [1, 'Điểm tối đa phải lớn hơn hoặc bằng 1.'],
      max: [100, 'Điểm tối đa không vượt quá 100.'],
    },
    allowLateSubmission: {
      type: Boolean,
      default: true,
    },
    latePenaltyPercent: {
      type: Number,
      default: 10,
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Assignment', assignmentSchema);
