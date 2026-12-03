const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let ioInstance = null;

const initSocket = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || '*',
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.userId = String(decoded.id);
      } catch (_err) {
        // Cho phép kết nối ở chế độ khách nhưng không gắn phòng cá nhân
      }
    }
    next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }

    socket.on('course:join', (courseId) => {
      if (courseId) {
        socket.join(`course:${courseId}`);
      }
    });

    socket.on('course:leave', (courseId) => {
      if (courseId) {
        socket.leave(`course:${courseId}`);
      }
    });
  });

  return ioInstance;
};

const getIO = () => ioInstance;

const emitToUser = (userId, event, payload) => {
  if (ioInstance && userId) {
    ioInstance.to(`user:${String(userId)}`).emit(event, payload);
  }
};

const emitToCourse = (courseId, event, payload) => {
  if (ioInstance && courseId) {
    ioInstance.to(`course:${String(courseId)}`).emit(event, payload);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToCourse,
};
