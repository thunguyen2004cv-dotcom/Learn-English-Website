const mongoose = require('mongoose');

const replySchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Nội dung phản hồi không được để trống.'],
      trim: true,
      maxlength: [2000, 'Phản hồi tối đa 2000 ký tự.'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const discussionSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    materialId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tiêu đề câu hỏi / thảo luận.'],
      trim: true,
      maxlength: [200, 'Tiêu đề tối đa 200 ký tự.'],
    },
    content: {
      type: String,
      required: [true, 'Vui lòng nhập nội dung câu hỏi / thảo luận.'],
      trim: true,
      maxlength: [3000, 'Nội dung tối đa 3000 ký tự.'],
    },
    isResolved: {
      type: Boolean,
      default: false,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    replies: [replySchema],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Discussion', discussionSchema);
