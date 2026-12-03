const multer = require('multer');
const ApiError = require('../utils/ApiError');

const notFound = (req, _res, next) => {
  next(new ApiError(404, `Không tìm thấy đường dẫn API: ${req.originalUrl}`));
};

const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Đã xảy ra lỗi máy chủ nội bộ.';

  // Mongoose: ObjectId không hợp lệ
  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Định dạng mã định danh (ID) không hợp lệ.';
  }

  // Mongoose: Trùng khóa duy nhất (Unique key)
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyValue || {});
    if (fields.includes('email')) {
      message = 'Địa chỉ email này đã được sử dụng bởi một tài khoản khác.';
    } else if (fields.includes('name') || fields.includes('slug')) {
      message = 'Tên danh mục này đã tồn tại trên hệ thống.';
    } else if (fields.includes('student') && fields.includes('course')) {
      message = 'Bạn đã ghi danh vào khóa học này trước đó.';
    } else {
      message = `Dữ liệu bị trùng lặp ở trường: ${fields.join(', ')}.`;
    }
  }

  // Mongoose: Lỗi kiểm tra dữ liệu (Validation)
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(' ');
  }

  // Multer: Lỗi upload file
  if (err instanceof multer.MulterError) {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Kích thước tệp tải lên vượt quá giới hạn tối đa (20MB).';
    } else {
      message = `Lỗi tải tệp lên: ${err.message}`;
    }
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && statusCode === 500 ? { stack: err.stack } : {}),
  });
};

module.exports = { notFound, errorHandler };
