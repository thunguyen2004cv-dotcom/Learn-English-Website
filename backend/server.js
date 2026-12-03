const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const dotenv = require('dotenv');

dotenv.config();

const connectDB = require('./src/config/db');
const { initSocket } = require('./src/utils/socket');
const authRoutes = require('./src/routes/authRoutes');
const categoryRoutes = require('./src/routes/categoryRoutes');
const courseRoutes = require('./src/routes/courseRoutes');
const enrollmentRoutes = require('./src/routes/enrollmentRoutes');
const assignmentRoutes = require('./src/routes/assignmentRoutes');
const quizRoutes = require('./src/routes/quizRoutes');
const liveSessionRoutes = require('./src/routes/liveSessionRoutes');
const discussionRoutes = require('./src/routes/discussionRoutes');
const reviewRoutes = require('./src/routes/reviewRoutes');
const notificationRoutes = require('./src/routes/notificationRoutes');
const aiRoutes = require('./src/routes/aiRoutes');
const adminRoutes = require('./src/routes/adminRoutes');
const { notFound, errorHandler } = require('./src/middlewares/errorMiddleware');

connectDB();

const app = express();
const httpServer = http.createServer(app);

// Khởi tạo Socket.io cho Thông báo thời gian thực, Thảo luận Q&A & Phòng học trực tiếp
initSocket(httpServer);

app.use(
  cors({
    origin: process.env.CLIENT_URL || '*',
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Phục vụ tĩnh thư mục tệp tải lên (PDF học liệu, bài nộp sinh viên)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check API
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    message: 'Online Classroom RESTful API & Socket.io đang hoạt động ổn định.',
    timestamp: new Date().toISOString(),
  });
});

// Mount RESTful API Routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', assignmentRoutes);
app.use('/api', quizRoutes);
app.use('/api', liveSessionRoutes);
app.use('/api', discussionRoutes);
app.use('/api', reviewRoutes);
app.use('/api/admin', adminRoutes);

// Xử lý lỗi tập trung
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`[Server] Online Classroom Backend + Socket.io đang chạy tại http://localhost:${PORT}`);
});
