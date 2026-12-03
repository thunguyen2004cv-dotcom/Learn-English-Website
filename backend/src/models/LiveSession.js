const mongoose = require('mongoose');

const attendeeSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    firstJoinedAt: {
      type: Date,
      default: Date.now,
    },
    lastJoinedAt: {
      type: Date,
      default: Date.now,
    },
    joinCount: {
      type: Number,
      default: 1,
    },
  },
  { _id: false }
);

const liveSessionSchema = new mongoose.Schema(
  {
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Vui lòng nhập tiêu đề buổi học trực tiếp.'],
      trim: true,
      maxlength: [150, 'Tiêu đề tối đa 150 ký tự.'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    scheduledStart: {
      type: Date,
      required: [true, 'Vui lòng chọn thời gian bắt đầu buổi học.'],
    },
    durationMinutes: {
      type: Number,
      default: 60,
      min: 10,
      max: 300,
    },
    roomCode: {
      type: String,
      required: true,
      trim: true,
    },
    externalMeetingUrl: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'ended'],
      default: 'scheduled',
    },
    attendees: [attendeeSchema],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('LiveSession', liveSessionSchema);
