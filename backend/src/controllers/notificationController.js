const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Lấy danh sách thông báo của người dùng hiện tại
// @route   GET /api/notifications
// @access  Private
const getMyNotifications = asyncHandler(async (req, res) => {
  const [items, unreadCount] = await Promise.all([
    Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
    Notification.countDocuments({ recipient: req.user._id, isRead: false }),
  ]);

  res.json({
    success: true,
    data: {
      items,
      unreadCount,
    },
  });
});

// @desc    Đánh dấu 1 thông báo đã đọc
// @route   PATCH /api/notifications/:id/read
// @access  Private
const markNotificationRead = asyncHandler(async (req, res) => {
  await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { isRead: true }
  );

  res.json({
    success: true,
    message: 'Đã đánh dấu đã đọc.',
  });
});

// @desc    Đánh dấu toàn bộ thông báo là đã đọc
// @route   PATCH /api/notifications/read-all
// @access  Private
const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, isRead: false },
    { isRead: true }
  );

  res.json({
    success: true,
    message: 'Đã đánh dấu đọc tất cả thông báo.',
  });
});

module.exports = {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
