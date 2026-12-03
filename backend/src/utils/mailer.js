const nodemailer = require('nodemailer');

const hasSmtpConfig = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let cachedTransporter = null;

const getTransporter = () => {
  if (!hasSmtpConfig()) return null;
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return cachedTransporter;
};

const sendMailSafe = async ({ to, subject, text, html }) => {
  const transporter = getTransporter();
  if (!transporter) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Dev Mailer] To: ${to} | Subject: ${subject} | Content: ${text || ''}`);
    }
    return { delivered: false, mode: 'dev-console' };
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"EduClass" <${process.env.SMTP_USER}>`,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true, mode: 'smtp' };
  } catch (err) {
    console.warn('[Mailer Warning] Không thể gửi email qua SMTP:', err.message);
    return { delivered: false, mode: 'smtp-error', error: err.message };
  }
};

module.exports = {
  hasSmtpConfig,
  sendMailSafe,
};
