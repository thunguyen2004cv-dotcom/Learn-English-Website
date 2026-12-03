const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Vui lòng nhập họ và tên.'],
      trim: true,
      maxlength: [100, 'Họ và tên không được vượt quá 100 ký tự.'],
    },
    email: {
      type: String,
      required: [true, 'Vui lòng nhập địa chỉ email.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Địa chỉ email không hợp lệ.'],
    },
    password: {
      type: String,
      required: [true, 'Vui lòng nhập mật khẩu.'],
      minlength: [6, 'Mật khẩu phải có ít nhất 6 ký tự.'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['admin', 'teacher', 'student'],
        message: 'Vai trò không hợp lệ (chỉ chấp nhận admin, teacher, student).',
      },
      default: 'student',
    },
    teacherStatus: {
      type: String,
      enum: ['approved', 'pending', 'rejected'],
      default: 'approved',
    },
    avatar: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
      maxlength: [500, 'Giới thiệu bản thân tối đa 500 ký tự.'],
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
    resetPasswordOtp: {
      type: String,
      select: false,
      default: null,
    },
    resetPasswordExpires: {
      type: Date,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
