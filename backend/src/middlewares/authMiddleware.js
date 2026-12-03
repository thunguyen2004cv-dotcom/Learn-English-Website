const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Xác thực bắt buộc bằng JWT và kiểm tra trạng thái khóa tài khoản
 */
const protect = asyncHandler(async (req, _res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    throw new ApiError(401, 'Vui lòng đăng nhập để truy cập tính năng này.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (_err) {
    throw new ApiError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
  }

  const user = await User.findById(decoded.id).select('-password');
  if (!user) {
    throw new ApiError(401, 'Tài khoản người dùng không còn tồn tại.');
  }

  if (user.isLocked) {
    throw new ApiError(403, 'Tài khoản của bạn đã bị Quản trị viên khóa. Vui lòng liên hệ hỗ trợ.');
  }

  req.user = user;
  next();
});

/**
 * Xác thực tùy chọn (dùng cho các trang công khai có nội dung mở rộng nếu đã đăng nhập)
 */
const optionalAuth = asyncHandler(async (req, _res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    const token = req.headers.authorization.split(' ')[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('-password');
      if (user && !user.isLocked) {
        req.user = user;
      }
    } catch (_err) {
      // Bỏ qua token lỗi ở chế độ optional
    }
  }
  next();
});

/**
 * Phân quyền theo danh sách vai trò (Role-Based Access Control)
 */
const authorize = (...roles) => {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Bạn không có quyền truy cập chức năng này (Yêu cầu vai trò: ${roles.join(', ')}).`
        )
      );
    }
    next();
  };
};

module.exports = { protect, optionalAuth, authorize };
