const Notification = require('../models/Notification');
const User = require('../models/User');
const { emitToUser } = require('./socket');
const { sendMailSafe, hasSmtpConfig } = require('./mailer');

const notifyUsers = async ({
  userIds = [],
  title,
  message,
  type = 'system',
  link = '',
  sendEmail = false,
}) => {
  try {
    const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => String(id)))];
    if (uniqueIds.length === 0) return [];

    const docs = uniqueIds.map((uid) => ({
      recipient: uid,
      title,
      message,
      type,
      link,
      isRead: false,
    }));

    const created = await Notification.insertMany(docs);

    for (const item of created) {
      emitToUser(item.recipient, 'notification:new', item);
    }

    if (sendEmail && hasSmtpConfig()) {
      const recipients = await User.find({ _id: { $in: uniqueIds } })
        .select('email fullName')
        .lean();
      await Promise.all(
        recipients.map((u) =>
          sendMailSafe({
            to: u.email,
            subject: `[EduClass] ${title}`,
            text: `Xin chào ${u.fullName},\n\n${message}\n\nTrân trọng,\nHệ thống EduClass`,
          })
        )
      );
    }

    return created;
  } catch (err) {
    console.warn('[Notification Warning]:', err.message);
    return [];
  }
};

module.exports = { notifyUsers };
