# EduClass — Hệ thống Lớp học Trực tuyến (Online Classroom)

Đồ án Tiểu luận Cuối kỳ học phần **Phát triển ứng dụng web (MERN Stack)** — Khoa Công nghệ Thông tin, Trường Đại học Công nghệ Đồng Nai (DNTU).

- **Giảng viên hướng dẫn:** Trần Sơn Hải
- **Nhóm sinh viên thực hiện:**
  1. **Phạm Công Minh** — MSSV: `1822041514`
  2. **Nguyễn Lê Anh Thư** — MSSV: `1822040540`
- **Kho mã nguồn GitHub:** https://github.com/thunguyen2004cv-dotcom/Learn-English-Website
- **Công nghệ sử dụng:** MongoDB, Express.js, React.js (Vite + Tailwind CSS + Context API), Node.js, Socket.io, WebRTC (Jitsi Embed), Nodemailer, Google Gemini API (`@google/genai`)

---

## 1. Giới thiệu Tổng quan & Các Phân hệ Chức năng

**EduClass** là nền tảng lớp học trực tuyến toàn diện kết nối **Quản trị viên**, **Giảng viên** và **Sinh viên** trên một không gian số thống nhất, kết hợp cả học tập bất đồng bộ lẫn tương tác thời gian thực:

### 1.1. Bảo mật, Xác thực & Phân quyền (`JWT + RBAC + OTP + Audit Logs`)
- Đăng ký, đăng nhập bảo mật bằng **JSON Web Token (JWT)**, mã hóa mật khẩu một chiều với `bcryptjs`, phân quyền chặt chẽ 3 vai trò (`admin`, `teacher`, `student`) và chặn tức thì tài khoản bị khóa (`isLocked`).
- **Khôi phục mật khẩu bằng mã OTP 6 chữ số** qua Email (`nodemailer`, tích hợp sẵn chế độ hiển thị OTP Demo cục bộ khi chưa cấu hình SMTP).
- **Quy trình Admin xét duyệt hồ sơ Giảng viên:** Tài khoản tự đăng ký vai trò Giảng viên ở trạng thái chờ duyệt (`pending`) cho đến khi được Quản trị viên phê duyệt mở lớp.
- **Nhật ký hoạt động hệ thống (`Audit Logs`):** Tự động ghi vết các thao tác nhạy cảm (khóa/mở khóa tài khoản, duyệt giảng viên, tạo/xóa lớp học, chấm điểm, đặt lại mật khẩu).

### 1.2. Phân hệ Giảng viên (`Teacher`)
- **Quản lý Lớp học chuyên sâu:** Tạo, sửa, ẩn/mở, xóa lớp học; thiết lập **Mã tham gia lớp riêng tư (`Invite Code`)**, **Giới hạn sĩ số tối đa**, **Chế độ xét duyệt ghi danh** và **Lộ trình học tuần tự (`Sequential Learning`)**.
- **Đề cương Học liệu theo Chương:** Đăng tải **Tài liệu PDF**, **Video bài giảng (YouTube Embed)**, **Bài đọc Markdown & Code block** phân cấp theo từng Chương/Học phần và sắp xếp thứ tự bài học.
- **Thi Trắc nghiệm Tự chấm (`Online Quiz`) & AI Sinh đề:** Biên soạn đề kiểm tra trắc nghiệm có giới hạn thời gian, số lần làm tối đa, trộn câu hỏi ngẫu nhiên hoặc sử dụng **Trợ lý AI sinh tự động bộ câu hỏi** từ học liệu khóa học.
- **Bài tập Tự luận, Chính sách Hạn nộp & AI Hỗ trợ Chấm điểm:** Cấu hình khóa nộp muộn hoặc tự động trừ `%` điểm nộp trễ; **kiểm tra tỷ lệ trùng lặp nội dung (Similarity Check)** giữa các bài nộp và nhận gợi ý điểm/nhận xét từ AI.
- **Phòng học Trực tiếp (`Live Classroom`) & Điểm danh Tự động:** Lên lịch buổi học trực tuyến, phát sóng phòng học Video WebRTC tích hợp sẵn (hoặc liên kết Google Meet/Zoom) và theo dõi danh sách sinh viên điểm danh tự động theo thời gian thực.
- **Sổ điểm Tổng hợp (`Gradebook`) & Xuất Bảng điểm Excel (`.csv`):** Tự động tính điểm tổng kết hệ 10 theo trọng số (20% Chuyên cần + 30% Trắc nghiệm + 50% Bài tập), xếp loại học lực và xuất tệp bảng điểm chuẩn UTF-8 mở trực tiếp trên Microsoft Excel.

### 1.3. Phân hệ Sinh viên (`Student`)
- **Ghi danh Linh hoạt:** Tìm kiếm, lọc khóa học theo danh mục, nhập Mã tham gia lớp (với lớp riêng tư) hoặc gửi yêu cầu xét duyệt ghi danh.
- **Phòng học Đa phương thức:** Xem bài giảng theo Chương, đánh dấu hoàn thành để cập nhật `%` tiến trình học tập và lưu **Ghi chú cá nhân gắn theo mốc thời gian Video (`Timestamp Notes`)**.
- **Làm bài Trắc nghiệm & Nộp bài tập:** Thi trắc nghiệm với đồng hồ đếm ngược tự động thu bài & xem giải thích đáp án tức thì; nộp/cập nhật bài tập kèm theo dõi lịch sử các lần nộp (`Submission History`).
- **Tương tác Thời gian thực & Trợ giảng Ảo AI:** Vào phòng học Video trực tiếp để điểm danh tự động, trao đổi trên **Diễn đàn Hỏi đáp Q&A (`Socket.io`)**, nhận **Thông báo chuông thời gian thực**, hỏi đáp 24/7 cùng **Trợ giảng Ảo AI** và đánh giá khóa học (`1–5 sao`).
- **Chứng chỉ Hoàn thành Khóa học (`E-Certificate PDF`):** Tự động cấp mã chứng chỉ duy nhất, tải chứng chỉ PDF khổ ngang A4 khi đạt `100%` tiến độ và tra cứu xác thực công khai tại `/verify-certificate`.

### 1.4. Phân hệ Quản trị viên (`Admin`)
- **Biểu đồ Thống kê Học tập (`Learning Analytics`):** Trực quan hóa phân bố khóa học theo danh mục, tỷ lệ chuyên cần sinh viên (hoàn thành 100%, đang học, cần nhắc nhở `< 40%`) và phổ điểm đánh giá toàn hệ thống.
- **Quản trị Người dùng & Phê duyệt Giảng viên:** Tìm kiếm, lọc đa tiêu chí, **Phê duyệt / Từ chối hồ sơ Giảng viên** và **Khóa / Mở khóa tài khoản**.
- **Quản lý Danh mục, Kiểm duyệt Khóa học & Tra cứu Nhật ký `Audit Logs`** có phân trang phía Server.

---

## 2. Cấu trúc Thư mục Dự án

```text
online-classroom/
├── backend/                          # RESTful API & Socket.io Server (Node.js + Express + Mongoose)
│   ├── src/
│   │   ├── config/                   # Kết nối MongoDB & cấu hình Multer upload tệp
│   │   ├── models/                   # 13 Mongoose Schemas:
│   │   │                             #   User, Category, Course, Enrollment, Assignment, Submission,
│   │   │                             #   Quiz, QuizAttempt, LiveSession, Discussion, Review,
│   │   │                             #   Notification, AuditLog
│   │   ├── middlewares/              # Xác thực JWT, phân quyền RBAC & xử lý lỗi tập trung
│   │   ├── controllers/              # Xử lý nghiệp vụ tách biệt theo từng phân hệ
│   │   ├── routes/                   # Định tuyến RESTful API
│   │   ├── utils/                    # Socket.io, AI Service, Mailer, PDF Certificate, Audit Logger
│   │   └── seed/                     # Script khởi tạo dữ liệu mẫu tiếng Việt toàn diện
│   ├── uploads/                      # Thư mục lưu tệp PDF học liệu & bài nộp sinh viên
│   ├── .env.example                  # Biến môi trường mẫu
│   └── server.js                     # Entry point HTTP Server + Socket.io
├── frontend/                         # Single Page Application (React + Vite + Tailwind CSS)
│   ├── src/
│   │   ├── api/                      # Axios JWT Interceptor & Socket.io Client
│   │   ├── context/                  # Quản lý state tập trung với AuthContext & ToastContext
│   │   ├── components/               # Navbar, NotificationBell, LiveClassroomPanel,
│   │   │                             # StudentQuizSection, DiscussionBoard, AiTutorPanel,
│   │   │                             # MarkdownRenderer, CourseCard, ProtectedRoute, Footer
│   │   └── pages/                    # Giao diện tách theo vai trò: public, student, teacher, admin
│   └── .env.example
├── .gitignore
└── README.md
```

---

## 3. Yêu cầu Môi trường & Hướng dẫn Cài đặt Cục bộ

### Yêu cầu cài đặt trước
- **Node.js** `>= 18.x` và **npm**
- **MongoDB Community Server** đang chạy cục bộ tại `mongodb://127.0.0.1:27017` (hoặc chuỗi kết nối **MongoDB Atlas**)

### Bước 1: Sao chép mã nguồn
```bash
git clone https://github.com/thunguyen2004cv-dotcom/Learn-English-Website.git
cd Learn-English-Website
```

### Bước 2: Cài đặt và cấu hình Backend
```bash
cd backend
npm install
```

Tạo tệp `.env` trong thư mục `backend/` dựa trên tệp `.env.example`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/online_classroom
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development

# Tùy chọn (Không bắt buộc — nếu để trống hệ thống tự dùng chế độ thông minh cục bộ):
GEMINI_API_KEY=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
```

Khởi tạo dữ liệu mẫu tiếng Việt (tự động tạo tài khoản các vai trò, khóa học theo chương, PDF mẫu, bài tập, đề Quiz, phòng học trực tiếp, thảo luận Q&A, đánh giá sao, chứng chỉ & nhật ký hệ thống):
```bash
npm run seed
```

Khởi chạy máy chủ Backend (mặc định tại `http://localhost:5000`):
```bash
npm start
# Hoặc chế độ tự động tải lại khi phát triển: npm run dev
```

### Bước 3: Cài đặt và khởi chạy Frontend
Mở một cửa sổ Terminal mới:
```bash
cd frontend
npm install
```

Tạo tệp `.env` trong thư mục `frontend/` dựa trên `.env.example`:
```env
VITE_API_URL=http://localhost:5000
```

Khởi chạy giao diện React (mặc định tại `http://localhost:5173`):
```bash
npm start
# Hoặc: npm run dev
```

Truy cập ứng dụng trên trình duyệt tại địa chỉ: **`http://localhost:5173`**

---

## 4. Tài khoản & Dữ liệu Mẫu Kiểm thử (Sau khi chạy `npm run seed`)

Mật khẩu chung cho toàn bộ tài khoản mẫu: **`123456`**

| Vai trò | Họ và tên | Email đăng nhập | Ghi chú kiểm thử |
| :--- | :--- | :--- | :--- |
| **Admin** | Quản trị viên Hệ thống | `admin@classroom.edu.vn` | Xem biểu đồ thống kê, duyệt GV, khóa user & Audit Logs |
| **Teacher** | TS. Trần Quang Minh | `gv.minh@classroom.edu.vn` | Phụ trách lớp `WEB301` & `FE204` (có Quiz, Live, Sổ điểm) |
| **Teacher** | ThS. Phạm Phương Lan | `gv.lan@classroom.edu.vn` | Phụ trách lớp `DSC202` & `UX105` (có SV chờ duyệt vào lớp) |
| **Teacher (Chờ duyệt)** | ThS. Hoàng Quốc Bảo | `gv.bao@classroom.edu.vn` | Hồ sơ GV đang chờ Admin phê duyệt (`teacherStatus: pending`) |
| **Student** | Phạm Công Minh | `sv.minh@classroom.edu.vn` | Có tiến độ 100% lớp `WEB301` (tải được Chứng chỉ PDF), đã điểm danh Live & có điểm bài tập |
| **Student** | Nguyễn Lê Anh Thư | `sv.thu@classroom.edu.vn` | Có tiến độ 100% lớp `DSC202` (tải được Chứng chỉ PDF), đã làm Quiz & ghi chú |
| **Student** | Lê Hoàng An | `sv.an@classroom.edu.vn` | Đã nộp bài tập chờ chấm điểm, đặt câu hỏi trên diễn đàn |
| **Student** | Đặng Minh Khoa | `sv.khoa@classroom.edu.vn` | Tài khoản đang bị khóa (`isLocked: true`) |

### Mã kiểm thử nhanh các tính năng mở rộng
- **Mã tham gia lớp riêng tư (`FE204` - React Hooks & Tailwind CSS):** `REACT2026` (kèm chế độ học tuần tự).
- **Mã tra cứu xác thực Chứng chỉ điện tử tại `/verify-certificate`:** `CERT-DSC202-A8F920` hoặc `CERT-WEB301-B7C310`.
