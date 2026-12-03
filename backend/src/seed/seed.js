const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../../.env') });

const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const LiveSession = require('../models/LiveSession');
const Discussion = require('../models/Discussion');
const Review = require('../models/Review');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');

/**
 * Sinh tệp PDF 1.4 chuẩn (không cần thư viện ngoài) để phục vụ demo tải học liệu & bài nộp
 */
const createSimplePdfFile = (filePath, lines) => {
  const escapePdf = (str) =>
    str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  const textOps = lines
    .map((line, index) => {
      const y = 760 - index * 24;
      const fontSize = index === 0 ? 18 : index === 1 ? 13 : 11;
      return `BT /F1 ${fontSize} Tf 50 ${y} Td (${escapePdf(line)}) Tj ET`;
    })
    .join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(textOps, 'utf8')} >>\nstream\n${textOps}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  fs.writeFileSync(filePath, pdf, 'utf8');
};

const seedData = async () => {
  try {
    await connectDB();

    const uploadDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // 1. Tạo các tệp PDF mẫu hợp lệ trong thư mục uploads/
    createSimplePdfFile(path.join(uploadDir, 'Tai-lieu-MERN-Stack.pdf'), [
      'TAI LIEU BAI GIANG: LAP TRINH WEB MERN STACK',
      'Hoc phan: WEB301 - Giang vien: TS. Tran Quang Minh',
      '------------------------------------------------------------',
      '1. Tong quan kien truc Client - Server voi RESTful API',
      '2. MongoDB & Mongoose Schema Design (Users, Courses, Enrollments)',
      '3. Xac thuc JWT (JSON Web Token) va Phan quyen RBAC',
      '4. Quan ly State tap trung tren React voi Context API & Hooks',
      '5. Tich hop Socket.io, Thi Trac nghiem va Tro giang AI',
    ]);

    createSimplePdfFile(path.join(uploadDir, 'De-cuong-React-Hooks.pdf'), [
      'CHUYEN DE: REACT FUNCTIONAL COMPONENTS & HOOKS',
      'Tai lieu tham khao chinh thuc danh cho Sinh vien',
      '------------------------------------------------------------',
      '- useState: Quan ly trang thai cuc bo trong Component',
      '- useEffect: Dong bo hoa du lieu va goi RESTful API',
      '- useContext: Chia se du lieu Xac thuc toan ung dung',
      '- Custom Hooks: Tai su dung logic nghiep vu hieu qua',
    ]);

    createSimplePdfFile(path.join(uploadDir, 'Tai-lieu-Khoa-hoc-Du-lieu.pdf'), [
      'NHAP MON KHOA HOC DU LIEU & PHAN TICH PYTHON',
      'Hoc phan: DSC202 - Giang vien: ThS. Pham Phuong Lan',
      '------------------------------------------------------------',
      '1. Quy trinh thu thap va tien xu ly du lieu thuc te',
      '2. Phan tich kham pha du lieu (EDA) voi Pandas & NumPy',
      '3. Truc quan hoa du lieu va danh gia mo hinh hoc may',
    ]);

    createSimplePdfFile(path.join(uploadDir, 'Bai-nop-NguyenLeAnhThu-WEB301.pdf'), [
      'BAI NOP THUC HANH TUAN 1 - MON LAP TRINH WEB MERN STACK',
      'Sinh vien thuc hien: Nguyen Le Anh Thu - MSSV: 1822040540',
      '------------------------------------------------------------',
      'Noi dung hoan thanh:',
      '- Thiet ke RESTful API chuan MVC voi Express.js & Mongoose',
      '- Xay dung co che dang nhap JWT va phan quyen 3 vai tro',
      '- Hoan thien giao dien Responsive voi React + Tailwind CSS',
    ]);

    // 2. Xóa toàn bộ dữ liệu cũ
    await Promise.all([
      AuditLog.deleteMany({}),
      Notification.deleteMany({}),
      Review.deleteMany({}),
      Discussion.deleteMany({}),
      LiveSession.deleteMany({}),
      QuizAttempt.deleteMany({}),
      Quiz.deleteMany({}),
      Submission.deleteMany({}),
      Assignment.deleteMany({}),
      Enrollment.deleteMany({}),
      Course.deleteMany({}),
      Category.deleteMany({}),
      User.deleteMany({}),
    ]);

    // 3. Khởi tạo Người dùng (Admin, Giảng viên chính thức, Giảng viên chờ duyệt, Sinh viên)
    const [
      admin,
      teacherMinh,
      teacherLan,
      teacherPending,
      studentThu,
      studentAn,
      studentBinh,
      studentKhoa,
    ] = await User.create([
      {
        fullName: 'Quản trị viên Hệ thống',
        email: 'admin@classroom.edu.vn',
        password: '123456',
        role: 'admin',
        teacherStatus: 'approved',
        bio: 'Ban quản trị đào tạo trực tuyến Online Classroom.',
      },
      {
        fullName: 'TS. Trần Quang Minh',
        email: 'gv.minh@classroom.edu.vn',
        password: '123456',
        role: 'teacher',
        teacherStatus: 'approved',
        bio: 'Giảng viên Bộ môn Công nghệ Phần mềm - 10 năm kinh nghiệm phát triển Full-Stack Web.',
      },
      {
        fullName: 'ThS. Phạm Phương Lan',
        email: 'gv.lan@classroom.edu.vn',
        password: '123456',
        role: 'teacher',
        teacherStatus: 'approved',
        bio: 'Giảng viên Khoa học Dữ liệu, Trí tuệ Nhân tạo và Thiết kế Trải nghiệm Người dùng.',
      },
      {
        fullName: 'ThS. Hoàng Quốc Bảo',
        email: 'gv.bao@classroom.edu.vn',
        password: '123456',
        role: 'teacher',
        teacherStatus: 'pending',
        bio: 'Giảng viên thỉnh giảng An toàn thông tin - Đang chờ Quản trị viên xét duyệt hồ sơ.',
      },
      {
        fullName: 'Nguyễn Lê Anh Thư',
        email: 'sv.thu@classroom.edu.vn',
        password: '123456',
        role: 'student',
        bio: 'Sinh viên Công nghệ Thông tin - MSSV: 1822040540.',
      },
      {
        fullName: 'Lê Hoàng An',
        email: 'sv.an@classroom.edu.vn',
        password: '123456',
        role: 'student',
        bio: 'Sinh viên năm 3 chuyên ngành Kỹ thuật Phần mềm.',
      },
      {
        fullName: 'Phạm Công Minh',
        email: 'sv.minh@classroom.edu.vn',
        password: '123456',
        role: 'student',
        bio: 'Sinh viên Công nghệ Thông tin - MSSV: 1822041514.',
      },
      {
        fullName: 'Đặng Minh Khoa (Tài khoản bị khóa)',
        email: 'sv.khoa@classroom.edu.vn',
        password: '123456',
        role: 'student',
        bio: 'Tài khoản mẫu đang bị tạm khóa để kiểm thử phân hệ Admin.',
        isLocked: true,
      },
    ]);

    // 4. Khởi tạo Danh mục Khóa học
    const [catWeb, catData, catUiUx, catCloud] = await Category.create([
      {
        name: 'Phát triển Web (Full-Stack)',
        description: 'Xây dựng ứng dụng web hiện đại với React, Node.js, Express và MongoDB.',
      },
      {
        name: 'Khoa học Dữ liệu & AI',
        description: 'Phân tích dữ liệu, Học máy (Machine Learning) và ứng dụng Trí tuệ nhân tạo.',
      },
      {
        name: 'Thiết kế Giao diện UI/UX',
        description: 'Tư duy thiết kế sản phẩm số, Wireframe, Prototype với Figma và hệ thống Design System.',
      },
      {
        name: 'Cơ sở Dữ liệu & Đám mây',
        description: 'Thiết kế CSDL SQL/NoSQL, tối ưu truy vấn và triển khai hạ tầng hệ thống.',
      },
    ]);

    // 5. Khởi tạo Khóa học kèm Học liệu phân cấp theo Chương (Chapter) & Thứ tự (Order)
    const [courseMern, courseReact, courseData, courseUx] = await Course.create([
      {
        title: 'Lập trình Web Toàn diện với MERN Stack',
        code: 'WEB301',
        description:
          'Khóa học trang bị kiến thức thực chiến từ thiết kế cơ sở dữ liệu NoSQL với MongoDB, xây dựng RESTful API chuẩn bảo mật JWT trên Node.js/Express đến phát triển SPA hiện đại bằng React.js, Socket.io và Tailwind CSS.',
        thumbnail:
          'https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=900&q=80',
        category: catWeb._id,
        teacher: teacherMinh._id,
        isPublished: true,
        sequentialLearning: false,
        averageRating: 4.8,
        reviewCount: 2,
        materials: [
          {
            chapter: 'Chương 1: Kiến trúc Nền tảng & Cơ sở dữ liệu',
            order: 1,
            title: 'Bài 1: Tổng quan kiến trúc MERN Stack & Thiết kế RESTful API',
            type: 'reading',
            description: 'Bài đọc nền tảng về luồng dữ liệu giữa React, Express và MongoDB.',
            content:
              '## Kiến trúc MERN Stack Toàn diện\n\nMERN Stack là tập hợp 4 công nghệ JavaScript đồng nhất giúp phát triển ứng dụng web Full-Stack tốc độ cao:\n\n1. **MongoDB:** Cơ sở dữ liệu hướng tài liệu (Document-oriented NoSQL) lưu trữ dữ liệu linh hoạt dưới dạng BSON.\n2. **Express.js:** Web framework gọn nhẹ chạy trên Node.js, hỗ trợ định tuyến (Routing), chuỗi Middleware xác thực JWT và xử lý lỗi tập trung.\n3. **React.js:** Thư viện xây dựng giao diện người dùng dựa trên Functional Components, Hooks và quản lý trạng thái tập trung qua Context API.\n4. **Node.js:** Môi trường thực thi JavaScript bất đồng bộ hiệu năng cao ở phía máy chủ.\n\n```js\n// Ví dụ Middleware kiểm tra phân quyền RBAC\nconst authorize = (...roles) => (req, res, next) => {\n  if (!roles.includes(req.user.role)) return res.status(403).json({ message: "Forbidden" });\n  next();\n};\n```\n\nNguyên tắc vàng khi thiết kế dự án: Tách biệt rõ 3 tầng Routes - Controllers - Models, không lưu thông tin nhạy cảm (.env) lên kho mã nguồn công khai.',
          },
          {
            chapter: 'Chương 1: Kiến trúc Nền tảng & Cơ sở dữ liệu',
            order: 2,
            title: 'Bài 2: Giáo trình PDF - Thiết kế Schema & Bảo mật JWT',
            type: 'pdf',
            description: 'Slide bài giảng chi tiết kèm sơ đồ luồng xác thực người dùng.',
            fileUrl: '/uploads/Tai-lieu-MERN-Stack.pdf',
            fileName: 'Tai-lieu-MERN-Stack.pdf',
          },
          {
            chapter: 'Chương 2: Xây dựng Backend & Tương tác Thời gian thực',
            order: 3,
            title: 'Bài 3: Video Hướng dẫn Xây dựng RESTful API với Node.js & Express',
            type: 'video',
            description: 'Video minh họa trực quan quy trình tổ chức thư mục Backend.',
            videoUrl: 'https://www.youtube.com/watch?v=Oe421EPjeBE',
          },
        ],
      },
      {
        title: 'Phát triển Giao diện Hiện đại với React Hooks & Tailwind CSS',
        code: 'FE204',
        description:
          'Làm chủ tư duy Component-Driven Development, tối ưu hóa hiệu năng render với React Hooks, quản lý State toàn cục bằng Context API và thiết kế Responsive chuẩn mực cùng Tailwind CSS.',
        thumbnail:
          'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80',
        category: catWeb._id,
        teacher: teacherMinh._id,
        isPublished: true,
        inviteCode: 'REACT2026',
        sequentialLearning: true,
        maxStudents: 50,
        averageRating: 5.0,
        reviewCount: 1,
        materials: [
          {
            chapter: 'Chương 1: Tư duy Component & React Hooks',
            order: 1,
            title: 'Bài 1: Tài liệu tổng hợp các React Hooks cốt lõi',
            type: 'pdf',
            description: 'Tài liệu tóm tắt useState, useEffect, useContext và Custom Hooks.',
            fileUrl: '/uploads/De-cuong-React-Hooks.pdf',
            fileName: 'De-cuong-React-Hooks.pdf',
          },
          {
            chapter: 'Chương 2: Thiết kế Giao diện với Tailwind CSS',
            order: 2,
            title: 'Bài 2: Quy chuẩn thiết kế Responsive Mobile-First với Tailwind CSS',
            type: 'reading',
            description: 'Hướng dẫn sử dụng hệ thống lưới Grid/Flexbox và hệ màu học thuật.',
            content:
              '## Thiết kế Responsive với Tailwind CSS\n\nTailwind CSS áp dụng phương pháp Utility-First giúp lập trình viên xây dựng giao diện nhất quán ngay trong JSX mà không gặp xung đột tên lớp CSS.\n\n- **Mặc định (< 640px):** Giao diện điện thoại di động.\n- **sm (640px), md (768px):** Máy tính bảng.\n- **lg (1024px), xl (1280px):** Màn hình máy tính để bàn.\n\nKhi kết hợp cùng React Context API, giao diện có thể phản hồi tức thì theo trạng thái đăng nhập và vai trò của người dùng (Admin / Teacher / Student).',
          },
        ],
      },
      {
        title: 'Nhập môn Khoa học Dữ liệu & Phân tích với Python',
        code: 'DSC202',
        description:
          'Khám phá quy trình làm sạch dữ liệu, phân tích thống kê mô tả, trực quan hóa biểu đồ chuyên sâu và xây dựng mô hình dự báo cơ bản phục vụ bài toán kinh tế - giáo dục.',
        thumbnail:
          'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
        category: catData._id,
        teacher: teacherLan._id,
        isPublished: true,
        averageRating: 5.0,
        reviewCount: 1,
        materials: [
          {
            chapter: 'Chương 1: Tiền xử lý & Khám phá Dữ liệu',
            order: 1,
            title: 'Bài 1: Giáo trình Nhập môn Khoa học Dữ liệu (PDF)',
            type: 'pdf',
            description: 'Tài liệu chính thức chương 1 - 3 của học phần DSC202.',
            fileUrl: '/uploads/Tai-lieu-Khoa-hoc-Du-lieu.pdf',
            fileName: 'Tai-lieu-Khoa-hoc-Du-lieu.pdf',
          },
          {
            chapter: 'Chương 2: Thực hành Phân tích với Pandas',
            order: 2,
            title: 'Bài 2: Video Tổng quan Phân tích Dữ liệu với Pandas',
            type: 'video',
            description: 'Hướng dẫn thao tác DataFrame và xử lý dữ liệu khuyết thiếu.',
            videoUrl: 'https://www.youtube.com/watch?v=vmEHCJofslg',
          },
        ],
      },
      {
        title: 'Thiết kế Hệ thống Giao diện Số (UI/UX Design System)',
        code: 'UX105',
        description:
          'Nắm vững nguyên lý thị giác, phân cấp thông tin (Visual Hierarchy), độ tương phản chuẩn WCAG và xây dựng bộ thư viện thành phần tái sử dụng cho ứng dụng Web/Mobile.',
        thumbnail:
          'https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=900&q=80',
        category: catUiUx._id,
        teacher: teacherLan._id,
        isPublished: true,
        requiresApproval: true,
        materials: [
          {
            chapter: 'Chương 1: Nguyên lý Khả dụng (Usability)',
            order: 1,
            title: 'Bài 1: 10 Nguyên tắc Usability Heuristics của Jakob Nielsen',
            type: 'reading',
            description: 'Tiêu chuẩn đánh giá tính khả dụng của mọi nền tảng học trực tuyến.',
            content:
              '## 10 Nguyên tắc Usability Heuristics\n\nMột hệ thống Lớp học Trực tuyến tốt cần đảm bảo người học luôn biết mình đang ở đâu và tiến độ đã đạt bao nhiêu phần trăm:\n\n1. Hiển thị rõ trạng thái hệ thống (Thanh tiến độ học tập, trạng thái Đã nộp / Đã chấm).\n2. Ngôn ngữ thân thiện, gần gũi với môi trường đại học.\n3. Phòng ngừa lỗi (Xác nhận trước khi xóa khóa học, kiểm tra định dạng và dung lượng tệp trước khi tải lên).\n4. Thiết kế tối giản, ưu tiên nội dung bài giảng và phản hồi của giảng viên.',
          },
        ],
      },
    ]);

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    // 6. Khởi tạo Ghi danh (Enrollments) kèm Tiến độ, Ghi chú cá nhân & Chứng chỉ mẫu
    await Enrollment.create([
      {
        student: studentThu._id,
        course: courseMern._id,
        status: 'approved',
        completedMaterials: [courseMern.materials[0]._id, courseMern.materials[1]._id],
        progressPercent: 67,
        notes: [
          {
            materialId: courseMern.materials[0]._id,
            content: 'Nhớ tách rõ 3 tầng Routes - Controllers - Models và dùng asyncHandler để bắt lỗi tập trung.',
            videoTimestamp: '',
          },
          {
            materialId: courseMern.materials[2]._id,
            content: 'Đoạn giải thích cách cấu hình CORS và biến môi trường .env cho Express.',
            videoTimestamp: '12:45',
          },
        ],
      },
      {
        student: studentThu._id,
        course: courseData._id,
        status: 'approved',
        completedMaterials: [courseData.materials[0]._id, courseData.materials[1]._id],
        progressPercent: 100,
        certificateCode: 'CERT-DSC202-A8F920',
        certificateIssuedAt: new Date(now - 1 * dayMs),
      },
      {
        student: studentAn._id,
        course: courseMern._id,
        status: 'approved',
        completedMaterials: [courseMern.materials[0]._id],
        progressPercent: 33,
      },
      {
        student: studentBinh._id,
        course: courseMern._id,
        status: 'approved',
        completedMaterials: [
          courseMern.materials[0]._id,
          courseMern.materials[1]._id,
          courseMern.materials[2]._id,
        ],
        progressPercent: 100,
        certificateCode: 'CERT-WEB301-B7C310',
        certificateIssuedAt: new Date(now - 12 * 3600 * 1000),
      },
      {
        student: studentAn._id,
        course: courseReact._id,
        status: 'approved',
        completedMaterials: [courseReact.materials[0]._id],
        progressPercent: 50,
      },
      {
        student: studentBinh._id,
        course: courseUx._id,
        status: 'pending', // Để Giảng viên Lan demo tính năng Duyệt sinh viên vào lớp!
        completedMaterials: [],
        progressPercent: 0,
      },
    ]);

    // 7. Khởi tạo Bài tập tự luận (Assignments) kèm chính sách hạn nộp
    const [assignMern1, assignMern2, assignData1] = await Assignment.create([
      {
        course: courseMern._id,
        title: 'Bài tập 1: Thiết kế Lược đồ Mongoose & Xây dựng Auth JWT API',
        description:
          'Sinh viên thiết kế các Schema (Users, Courses, Enrollments, Assignments) bằng Mongoose và cài đặt chức năng Đăng ký / Đăng nhập sử dụng JSON Web Token phân chia 3 vai trò Admin, Teacher, Student. Nộp báo cáo PDF hoặc đường dẫn GitHub kèm thuyết minh.',
        attachmentUrl: '/uploads/Tai-lieu-MERN-Stack.pdf',
        attachmentName: 'De-bai-Thuc-hanh-Tuan-1.pdf',
        dueDate: new Date(now + 7 * dayMs),
        maxScore: 10,
        allowLateSubmission: true,
        latePenaltyPercent: 10,
      },
      {
        course: courseMern._id,
        title: 'Bài tập 2: Xây dựng Giao diện Phòng học Trực tuyến & Socket.io',
        description:
          'Phát triển giao diện Frontend bằng Functional Components & Hooks, tích hợp Axios Interceptor tự động đính kèm JWT, thông báo thời gian thực và hiển thị tiến trình hoàn thành bài học cho Sinh viên.',
        dueDate: new Date(now + 14 * dayMs),
        maxScore: 10,
        allowLateSubmission: false,
        latePenaltyPercent: 20,
      },
      {
        course: courseData._id,
        title: 'Bài tập Thực hành: Làm sạch & Trực quan hóa Bộ dữ liệu Sinh viên',
        description:
          'Sử dụng thư viện Pandas và Matplotlib để thống kê tỷ lệ hoàn thành khóa học và phân phối điểm số cuối kỳ. Nộp nhận xét tổng kết hoặc tệp PDF báo cáo.',
        dueDate: new Date(now + 10 * dayMs),
        maxScore: 10,
        allowLateSubmission: true,
        latePenaltyPercent: 15,
      },
    ]);

    // 8. Khởi tạo Bài nộp (Submissions) - Gồm bài đã chấm, bài chờ chấm & lịch sử nộp lại
    await Submission.create([
      {
        assignment: assignMern1._id,
        student: studentThu._id,
        textContent:
          'Em đã hoàn thành thiết kế Mongoose Schema chuẩn hóa (Users, Categories, Courses, Enrollments, Assignments, Submissions) và cài đặt đầy đủ Middleware xác thực JWT + RBAC. Em đính kèm file báo cáo chi tiết bên dưới ạ.',
        fileUrl: '/uploads/Bai-nop-NguyenLeAnhThu-WEB301.pdf',
        fileName: 'Bai-nop-NguyenLeAnhThu-WEB301.pdf',
        isLate: false,
        rawScore: 9.5,
        score: 9.5,
        feedback:
          'Bài làm rất xuất sắc! Cấu trúc tách lớp Routes - Controllers - Models rõ ràng, xử lý khóa tài khoản (isLocked) chặt chẽ và tài liệu trình bày mạch lạc.',
        submissionHistory: [
          {
            textContent: 'Bản nháp lần 1: Em gửi trước sơ đồ ERD và 4 Schema cơ bản.',
            fileUrl: '',
            fileName: '',
            submittedAt: new Date(now - 3 * dayMs),
            isLate: false,
          },
        ],
        submittedAt: new Date(now - 2 * dayMs),
        gradedAt: new Date(now - 1 * dayMs),
      },
      {
        assignment: assignMern1._id,
        student: studentAn._id,
        textContent:
          'Em đã thiết kế các Schema Mongoose cho hệ thống lớp học trực tuyến và hoàn thiện API đăng nhập bảo mật bằng JWT kèm phân quyền RBAC 3 vai trò. Nhờ thầy xem và góp ý giúp em ạ!',
        fileUrl: '',
        fileName: '',
        isLate: false,
        score: null,
        feedback: '',
        submittedAt: new Date(now - 6 * 3600 * 1000),
      },
      {
        assignment: assignMern1._id,
        student: studentBinh._id,
        textContent:
          'Em nộp báo cáo thiết kế Mongoose Schema chuẩn hóa (Users, Categories, Courses, Enrollments) và xây dựng Middleware xác thực JWT + RBAC cho hệ thống lớp học.',
        fileUrl: '',
        fileName: '',
        isLate: false,
        rawScore: 8.5,
        score: 8.5,
        feedback: 'Nắm vững kiến trúc RESTful API, cần bổ sung thêm kiểm thử các trường hợp biên.',
        submittedAt: new Date(now - 20 * 3600 * 1000),
        gradedAt: new Date(now - 10 * 3600 * 1000),
      },
      {
        assignment: assignData1._id,
        student: studentThu._id,
        textContent:
          'Báo cáo phân tích dữ liệu học tập: Nhóm sinh viên hoàn thành trên 80% học liệu có điểm trung bình bài tập cao hơn 2.1 điểm so với nhóm dưới 50%.',
        isLate: false,
        rawScore: 9.0,
        score: 9.0,
        feedback: 'Phân tích số liệu hợp lý, nhận xét có chiều sâu thực tiễn.',
        submittedAt: new Date(now - 3 * dayMs),
        gradedAt: new Date(now - 2 * dayMs),
      },
    ]);

    // 9. Khởi tạo Đề thi Trắc nghiệm (Quizzes) & Lịch sử làm bài (QuizAttempts)
    const [quizMern, quizData] = await Quiz.create([
      {
        course: courseMern._id,
        title: 'Kiểm tra Trắc nghiệm Chương 1: Kiến trúc MERN, RESTful API & JWT',
        description:
          'Đề kiểm tra nhanh 4 câu hỏi củng cố kiến thức về MongoDB, Express Middleware, xác thực JSON Web Token và React Hooks.',
        durationMinutes: 10,
        dueDate: new Date(now + 14 * dayMs),
        maxAttempts: 3,
        shuffleQuestions: true,
        passingScore: 5,
        questions: [
          {
            questionText: 'Trong kiến trúc MERN Stack, thành phần nào đóng vai trò Web Framework xử lý RESTful API và chuỗi Middleware ở phía máy chủ?',
            options: ['Express.js', 'React.js', 'Tailwind CSS', 'Mongoose Compass'],
            correctOptionIndex: 0,
            explanation: 'Express.js chạy trên nền tảng Node.js, đảm nhiệm định tuyến API và xử lý chuỗi Middleware.',
            points: 2.5,
          },
          {
            questionText: 'Khi xác thực bằng JWT (JSON Web Token), phía Client thường đính kèm Token vào Header nào của HTTP Request?',
            options: [
              'Authorization: Bearer <token>',
              'Content-Type: application/jwt',
              'Accept-Encoding: token',
              'X-Powered-By: JWT',
            ],
            correctOptionIndex: 0,
            explanation: 'Chuẩn phổ biến nhất là gửi qua HTTP Header Authorization với tiền tố Bearer.',
            points: 2.5,
          },
          {
            questionText: 'Phương pháp nào được khuyến nghị để bảo vệ mật khẩu người dùng trước khi lưu vào MongoDB?',
            options: [
              'Băm mật khẩu một chiều có muối (Salt) bằng thư viện bcryptjs',
              'Lưu trực tiếp mật khẩu dạng văn bản thuần (Plain text)',
              'Chỉ mã hóa Base64 mật khẩu để dễ giải mã ngược',
              'Lưu mật khẩu vào URL Query String',
            ],
            correctOptionIndex: 0,
            explanation: 'bcryptjs băm một chiều kèm Salt giúp chống tấn công Rainbow Table ngay cả khi lộ CSDL.',
            points: 2.5,
          },
          {
            questionText: 'Trong React, Hook nào dùng để thực thi các tác vụ phụ (Side Effects) như gọi API lấy danh sách khóa học khi Component được mount?',
            options: ['useEffect', 'useMemo', 'useId', 'useDebugValue'],
            correctOptionIndex: 0,
            explanation: 'useEffect cho phép đồng bộ dữ liệu từ RESTful API sau khi Component render.',
            points: 2.5,
          },
        ],
      },
      {
        course: courseData._id,
        title: 'Trắc nghiệm Ôn tập: Tiền xử lý Dữ liệu với Pandas & NumPy',
        description: 'Kiểm tra kiến thức nền tảng về xử lý giá trị khuyết thiếu và thống kê mô tả.',
        durationMinutes: 15,
        dueDate: new Date(now + 10 * dayMs),
        maxAttempts: 3,
        shuffleQuestions: false,
        passingScore: 6,
        questions: [
          {
            questionText: 'Phương thức nào trong thư viện Pandas giúp xem nhanh các chỉ số thống kê mô tả (mean, std, min, max) của DataFrame?',
            options: ['df.describe()', 'df.drop_duplicates()', 'df.rename()', 'df.to_csv()'],
            correctOptionIndex: 0,
            explanation: 'df.describe() tổng hợp nhanh số lượng, trung bình, độ lệch chuẩn và các tứ phân vị.',
            points: 5,
          },
          {
            questionText: 'Để kiểm tra tổng số giá trị bị khuyết (NaN/Null) theo từng cột trong Pandas DataFrame, câu lệnh nào chính xác nhất?',
            options: ['df.isnull().sum()', 'df.head(5)', 'df.sort_values()', 'df.columns'],
            correctOptionIndex: 0,
            explanation: 'df.isnull().sum() đếm tổng số ô rỗng trên từng cột dữ liệu.',
            points: 5,
          },
        ],
      },
    ]);

    await QuizAttempt.create([
      {
        quiz: quizMern._id,
        course: courseMern._id,
        student: studentThu._id,
        answers: quizMern.questions.map((q) => ({
          questionId: q._id,
          selectedOptionIndex: 0,
          isCorrect: true,
        })),
        score: 10,
        correctCount: 4,
        totalQuestions: 4,
        passed: true,
        durationSeconds: 185,
        submittedAt: new Date(now - 1 * dayMs),
      },
      {
        quiz: quizData._id,
        course: courseData._id,
        student: studentThu._id,
        answers: quizData.questions.map((q) => ({
          questionId: q._id,
          selectedOptionIndex: 0,
          isCorrect: true,
        })),
        score: 10,
        correctCount: 2,
        totalQuestions: 2,
        passed: true,
        durationSeconds: 120,
        submittedAt: new Date(now - 2 * dayMs),
      },
    ]);

    // 10. Khởi tạo Phòng học Trực tiếp (Live Sessions) kèm dữ liệu Điểm danh tự động
    await LiveSession.create([
      {
        course: courseMern._id,
        title: 'Buổi học Trực tiếp Tuần 4: Giải đáp Đồ án MERN Stack & Tối ưu Bảo mật JWT',
        description:
          'Phòng học Video trực tiếp tích hợp WebRTC (chia sẻ màn hình, hỏi đáp trực tiếp) và ghi nhận điểm danh tự động.',
        scheduledStart: new Date(now - 15 * 60 * 1000),
        durationMinutes: 90,
        roomCode: 'EduClass_WEB301_LiveDemo2026',
        externalMeetingUrl: '',
        status: 'live',
        attendees: [
          {
            student: studentThu._id,
            firstJoinedAt: new Date(now - 10 * 60 * 1000),
            lastJoinedAt: new Date(now - 5 * 60 * 1000),
            joinCount: 1,
          },
          {
            student: studentBinh._id,
            firstJoinedAt: new Date(now - 8 * 60 * 1000),
            lastJoinedAt: new Date(now - 8 * 60 * 1000),
            joinCount: 1,
          },
        ],
      },
      {
        course: courseMern._id,
        title: 'Phụ đạo Cuối kỳ: Hướng dẫn Triển khai & Báo cáo Tiểu luận',
        description: 'Tổng duyệt kiến trúc mã nguồn và giải đáp câu hỏi vấn đáp cuối kỳ.',
        scheduledStart: new Date(now + 3 * dayMs),
        durationMinutes: 60,
        roomCode: 'EduClass_WEB301_ReviewFinal',
        externalMeetingUrl: '',
        status: 'scheduled',
        attendees: [],
      },
    ]);

    // 11. Khởi tạo Diễn đàn Thảo luận & Hỏi đáp (Discussions)
    await Discussion.create([
      {
        course: courseMern._id,
        materialId: courseMern.materials[0]._id,
        author: studentThu._id,
        title: 'Nên lưu JWT ở localStorage hay HttpOnly Cookie trong thực tế?',
        content:
          'Thưa thầy, trong bài giảng Chương 1 mình đang dùng Axios Interceptor đính kèm Bearer Token. Em muốn hỏi ưu nhược điểm khi kết hợp thêm Refresh Token ở môi trường Production ạ?',
        isResolved: true,
        isPinned: true,
        replies: [
          {
            author: teacherMinh._id,
            content:
              'Câu hỏi rất hay! Với SPA học thuật, Bearer Token qua Header giúp tách biệt Frontend/Backend rất trực quan. Khi lên Production quy mô lớn, các em nên lưu Refresh Token trong HttpOnly Cookie để chống XSS kết hợp Access Token ngắn hạn.',
            createdAt: new Date(now - 18 * 3600 * 1000),
          },
        ],
      },
      {
        course: courseMern._id,
        materialId: null,
        author: studentAn._id,
        title: 'Hỏi về cấu trúc thư mục nộp Bài tập thực hành số 1',
        content:
          'Chào thầy và các bạn, khi nén file .zip nộp bài tập thì mình nhớ loại bỏ thư mục node_modules đúng không ạ?',
        isResolved: false,
        replies: [],
      },
    ]);

    // 12. Khởi tạo Đánh giá Khóa học (Reviews)
    await Review.create([
      {
        course: courseMern._id,
        student: studentThu._id,
        rating: 5,
        comment:
          'Giáo trình cực kỳ mạch lạc, có đầy đủ cả PDF, video minh họa, bài kiểm tra trắc nghiệm và trợ giảng AI hỗ trợ giải đáp rất nhanh!',
      },
      {
        course: courseMern._id,
        student: studentBinh._id,
        rating: 5,
        comment: 'Thầy Minh chấm bài và nhận xét rất chi tiết, sát thực tế đi làm.',
      },
      {
        course: courseReact._id,
        student: studentAn._id,
        rating: 5,
        comment: 'Lộ trình học tuần tự theo từng chương giúp nắm chắc React Hooks rất hiệu quả.',
      },
      {
        course: courseData._id,
        student: studentThu._id,
        rating: 5,
        comment: 'Bài giảng trực quan, hoàn thành xong 100% nhận được ngay chứng chỉ PDF rất đẹp.',
      },
    ]);

    // Đồng bộ chính xác điểm trung bình & tổng lượt đánh giá cho toàn bộ khóa học
    await Promise.all([
      Course.findByIdAndUpdate(courseMern._id, { averageRating: 5.0, reviewCount: 2 }),
      Course.findByIdAndUpdate(courseReact._id, { averageRating: 5.0, reviewCount: 1 }),
      Course.findByIdAndUpdate(courseData._id, { averageRating: 5.0, reviewCount: 1 }),
    ]);

    // 13. Khởi tạo Thông báo mẫu & Nhật ký hoạt động (Audit Logs)
    await Notification.create([
      {
        recipient: studentThu._id,
        title: '🔴 ĐANG TRỰC TIẾP: Lớp WEB301',
        message: 'Buổi học "Giải đáp Đồ án MERN Stack & Tối ưu Bảo mật JWT" đang diễn ra!',
        type: 'live',
        link: `/student/courses/${courseMern._id}`,
        isRead: false,
      },
      {
        recipient: studentThu._id,
        title: 'Đã có điểm Bài tập 1 (Lớp WEB301)',
        message: 'TS. Trần Quang Minh đã chấm bài nộp của bạn: 9.5/10 điểm.',
        type: 'grade',
        link: `/student/courses/${courseMern._id}`,
        isRead: false,
      },
      {
        recipient: teacherMinh._id,
        title: 'Bài nộp mới chờ chấm điểm (WEB301)',
        message: 'Sinh viên Lê Hoàng An vừa nộp Bài tập 1.',
        type: 'assignment',
        link: `/teacher/courses/${courseMern._id}`,
        isRead: false,
      },
      {
        recipient: admin._id,
        title: 'Yêu cầu phê duyệt Giảng viên mới',
        message: 'ThS. Hoàng Quốc Bảo (gv.bao@classroom.edu.vn) đang chờ phê duyệt quyền Giảng viên.',
        type: 'system',
        link: '/admin',
        isRead: false,
      },
    ]);

    await AuditLog.create([
      {
        actor: admin._id,
        actorName: admin.fullName,
        actorRole: 'admin',
        action: 'SYSTEM_SEED',
        targetType: 'System',
        targetName: 'EduClass Database',
        details: 'Khởi tạo dữ liệu mẫu toàn hệ thống thành công.',
      },
      {
        actor: admin._id,
        actorName: admin.fullName,
        actorRole: 'admin',
        action: 'USER_LOCK',
        targetType: 'User',
        targetName: `${studentKhoa.fullName} (${studentKhoa.email})`,
        details: 'Tạm khóa tài khoản vi phạm quy chế học vụ.',
      },
      {
        actor: teacherMinh._id,
        actorName: teacherMinh.fullName,
        actorRole: 'teacher',
        action: 'SUBMISSION_GRADE',
        targetType: 'Submission',
        targetName: 'Nguyễn Lê Anh Thư - Bài tập 1 (WEB301)',
        details: 'Chấm điểm 9.5/10.',
      },
    ]);

    void catCloud;
    void teacherPending;

    console.log('============================================================');
    console.log('KHOI TAO DU LIEU MAU (SEED) THANH CONG!');
    console.log('Mat khau chung cho tat ca tai khoan mau: 123456');
    console.log('- Admin           : admin@classroom.edu.vn');
    console.log('- Giang vien      : gv.minh@classroom.edu.vn | gv.lan@classroom.edu.vn');
    console.log('- GV cho duyet    : gv.bao@classroom.edu.vn');
    console.log('- Sinh vien       : sv.minh@classroom.edu.vn | sv.thu@classroom.edu.vn | sv.an@classroom.edu.vn');
    console.log('- Tai khoan khoa  : sv.khoa@classroom.edu.vn');
    console.log('- Ma lop FE204    : REACT2026');
    console.log('============================================================');

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('[Seed Error] Lỗi khởi tạo dữ liệu mẫu:', error);
    process.exit(1);
  }
};

seedData();
