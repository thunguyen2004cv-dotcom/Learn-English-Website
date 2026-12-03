const crypto = require('crypto');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');
const { sendMailSafe } = require('../utils/mailer');
const { notifyUsers } = require('../utils/notificationService');
const { logAudit } = require('../utils/auditLogger');

const formatUserResponse = (user) => ({
  _id: user._id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  teacherStatus: user.teacherStatus || 'approved',
  avatar: user.avatar,
  bio: user.bio,
  isLocked: user.isLocked,
  createdAt: user.createdAt,
});

// @desc    Đăng ký tài khoản mới (Student kích hoạt ngay; Teacher chờ Admin phê duyệt)
// @route   POST /api/auth/register
// @access  Public
const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, role, bio } = req.body;

  if (!fullName || !email || !password) {
    throw new ApiError(400, 'Vui lòng điền đầy đủ họ tên, email và mật khẩu.');
  }

  if (role === 'admin') {
    throw new ApiError(403, 'Không thể tự đăng ký tài khoản Quản trị viên.');
  }

  const allowedRole = role === 'teacher' ? 'teacher' : 'student';
  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'Địa chỉ email này đã được đăng ký.');
  }

  const teacherStatus = allowedRole === 'teacher' ? 'pending' : 'approved';

  const user = await User.create({
    fullName,
    email: normalizedEmail,
    password,
    role: allowedRole,
    teacherStatus,
    bio: bio || '',
  });

  if (allowedRole === 'teacher') {
    const admins = await User.find({ role: 'admin' }).select('_id').lean();
    await notifyUsers({
      userIds: admins.map((a) => a._id),
      title: 'Yêu cầu phê duyệt Giảng viên mới',
      message: `${user.fullName} (${user.email}) vừa đăng ký tài khoản Giảng viên và đang chờ xét duyệt.`,
      type: 'system',
      link: '/admin',
    });
  }

  await logAudit({
    actor: user,
    action: 'USER_REGISTER',
    targetType: 'User',
    targetName: user.email,
    details: `Đăng ký vai trò ${allowedRole} (${teacherStatus})`,
  });

  const token = generateToken(user);

  res.status(201).json({
    success: true,
    message:
      allowedRole === 'teacher'
        ? 'Đăng ký thành công! Hồ sơ Giảng viên của bạn đang chờ Quản trị viên phê duyệt để mở lớp.'
        : 'Đăng ký tài khoản thành công.',
    data: {
      token,
      user: formatUserResponse(user),
    },
  });
});

// @desc    Đăng nhập và nhận JWT
// @route   POST /api/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, 'Vui lòng nhập đầy đủ email và mật khẩu.');
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    throw new ApiError(401, 'Email hoặc mật khẩu không chính xác.');
  }

  if (user.isLocked) {
    throw new ApiError(
      403,
      'Tài khoản của bạn đã bị Quản trị viên khóa. Vui lòng liên hệ bộ phận quản trị.'
    );
  }

  const token = generateToken(user);

  res.json({
    success: true,
    message: 'Đăng nhập thành công.',
    data: {
      token,
      user: formatUserResponse(user),
    },
  });
});

// @desc    Lấy thông tin người dùng hiện tại
// @route   GET /api/auth/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    data: formatUserResponse(req.user),
  });
});

// @desc    Cập nhật thông tin hồ sơ cá nhân / mật khẩu
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, bio, avatar, currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new ApiError(404, 'Không tìm thấy người dùng.');
  }

  if (fullName !== undefined) user.fullName = fullName;
  if (bio !== undefined) user.bio = bio;
  if (avatar !== undefined) user.avatar = avatar;

  if (newPassword) {
    if (!currentPassword) {
      throw new ApiError(400, 'Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu mới.');
    }
    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      throw new ApiError(400, 'Mật khẩu hiện tại không chính xác.');
    }
    user.password = newPassword;
  }

  await user.save();

  res.json({
    success: true,
    message: 'Cập nhật hồ sơ thành công.',
    data: formatUserResponse(user),
  });
});

// @desc    Gửi mã OTP đặt lại mật khẩu về Email
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) {
    throw new ApiError(400, 'Vui lòng nhập địa chỉ email đã đăng ký.');
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select(
    '+resetPasswordOtp +resetPasswordExpires'
  );
  if (!user) {
    throw new ApiError(404, 'Không tìm thấy tài khoản nào gắn với địa chỉ email này.');
  }

  const otp = String(crypto.randomInt(100000, 999999));
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

  user.resetPasswordOtp = otpHash;
  user.resetPasswordExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 phút
  await user.save();

  const mailResult = await sendMailSafe({
    to: user.email,
    subject: '[EduClass] Mã OTP khôi phục mật khẩu của bạn',
    text: `Xin chào ${user.fullName},\n\nMã OTP đặt lại mật khẩu của bạn là: ${otp} (hiệu lực trong 10 phút).\nNếu bạn không yêu cầu thao tác này, vui lòng bỏ qua email.`,
  });

  res.json({
    success: true,
    message: mailResult.delivered
      ? 'Đã gửi mã OTP 6 chữ số tới hộp thư email của bạn.'
      : 'Đã tạo mã OTP khôi phục mật khẩu (Chế độ Demo cục bộ không cấu hình SMTP).',
    data: {
      email: user.email,
      expiresInMinutes: 10,
      ...(mailResult.delivered ? {} : { devOtp: otp }),
    },
  });
});

// @desc    Xác thực mã OTP và đặt lại mật khẩu mới
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;

  if (!email || !otp || !newPassword) {
    throw new ApiError(400, 'Vui lòng nhập đầy đủ email, mã OTP và mật khẩu mới.');
  }

  if (String(newPassword).length < 6) {
    throw new ApiError(400, 'Mật khẩu mới phải có tối thiểu 6 ký tự.');
  }

  const otpHash = crypto.createHash('sha256').update(String(otp).trim()).digest('hex');

  const user = await User.findOne({
    email: email.toLowerCase().trim(),
    resetPasswordOtp: otpHash,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+password +resetPasswordOtp +resetPasswordExpires');

  if (!user) {
    throw new ApiError(400, 'Mã OTP không chính xác hoặc đã hết thời hạn 10 phút.');
  }

  user.password = newPassword;
  user.resetPasswordOtp = null;
  user.resetPasswordExpires = null;
  await user.save();

  await logAudit({
    actor: user,
    action: 'PASSWORD_RESET_OTP',
    targetType: 'User',
    targetName: user.email,
    details: 'Khôi phục mật khẩu thành công qua mã OTP.',
  });

  res.json({
    success: true,
    message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.',
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  forgotPassword,
  resetPassword,
};
