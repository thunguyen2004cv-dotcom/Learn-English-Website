const mongoose = require('mongoose');

const materialSchema = new mongoose.Schema(
  {
    chapter: {
      type: String,
      default: 'Chương 1: Kiến thức nền tảng',
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tiêu đề tài liệu/bài giảng.'],
      trim: true,
    },
    type: {
      type: String,
      enum: {
        values: ['pdf', 'video', 'reading'],
        message: 'Loại tài liệu phải là pdf, video hoặc reading.',
      },
      required: true,
    },
    description: {
      type: String,
      default: '',
    },
    fileUrl: {
      type: String,
      default: '',
    },
    fileName: {
      type: String,
      default: '',
    },
    videoUrl: {
      type: String,
      default: '',
    },
    content: {
      type: String,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tên khóa học.'],
      trim: true,
      maxlength: [150, 'Tên khóa học không vượt quá 150 ký tự.'],
    },
    code: {
      type: String,
      required: [true, 'Vui lòng nhập mã lớp học (VD: WEB301).'],
      uppercase: true,
      trim: true,
      maxlength: [20, 'Mã lớp tối đa 20 ký tự.'],
    },
    description: {
      type: String,
      required: [true, 'Vui lòng nhập mô tả khóa học.'],
      trim: true,
    },
    thumbnail: {
      type: String,
      default: '',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Vui lòng chọn danh mục cho khóa học.'],
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    materials: [materialSchema],
    isPublished: {
      type: Boolean,
      default: true,
    },
    inviteCode: {
      type: String,
      default: '',
      uppercase: true,
      trim: true,
      maxlength: [20, 'Mã tham gia lớp tối đa 20 ký tự.'],
    },
    requiresApproval: {
      type: Boolean,
      default: false,
    },
    maxStudents: {
      type: Number,
      default: 0,
      min: 0,
    },
    sequentialLearning: {
      type: Boolean,
      default: false,
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Course', courseSchema);
