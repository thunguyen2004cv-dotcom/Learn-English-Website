import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GraduationCap, LogIn, Sparkles, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const DEMO_ACCOUNTS = [
  {
    label: 'SV (Phạm Công Minh)',
    email: 'sv.minh@classroom.edu.vn',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  {
    label: 'SV (Nguyễn Lê Anh Thư)',
    email: 'sv.thu@classroom.edu.vn',
    badge: 'bg-teal-100 text-teal-700',
  },
  {
    label: 'Giảng viên (TS. Minh)',
    email: 'gv.minh@classroom.edu.vn',
    badge: 'bg-indigo-100 text-indigo-700',
  },
  {
    label: 'Quản trị viên (Admin)',
    email: 'admin@classroom.edu.vn',
    badge: 'bg-rose-100 text-rose-700',
  },
  {
    label: 'GV chờ duyệt (Quốc Bảo)',
    email: 'gv.bao@classroom.edu.vn',
    badge: 'bg-amber-100 text-amber-800',
  },
  {
    label: 'Tài khoản bị khóa',
    email: 'sv.khoa@classroom.edu.vn',
    badge: 'bg-slate-200 text-slate-700',
  },
];

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectAfterLogin = (user) => {
    const from = location.state?.from?.pathname;
    const isRoleMismatch =
      from &&
      ((from.startsWith('/admin') && user.role !== 'admin') ||
        (from.startsWith('/teacher') && user.role !== 'teacher') ||
        (from.startsWith('/student') && user.role !== 'student'));

    if (from && from !== '/login' && !isRoleMismatch) {
      navigate(from, { replace: true });
      return;
    }
    if (user.role === 'admin') navigate('/admin', { replace: true });
    else if (user.role === 'teacher') navigate('/teacher', { replace: true });
    else navigate('/student', { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedUser = await login(email, password);
      showToast(`Xin chào, ${loggedUser.fullName}!`, 'success');
      redirectAfterLogin(loggedUser);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('123456');
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-5xl items-center justify-center px-4 py-10">
      <div className="grid w-full overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl lg:grid-cols-12">
        {/* Cột trái giới thiệu */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-8 text-white">
          <div>
            <div className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur">
              <GraduationCap className="h-4 w-4" />
              Nền tảng Lớp học Trực tuyến
            </div>
            <h2 className="mt-6 text-2xl font-extrabold leading-snug">
              Kết nối Giảng viên & Sinh viên trên một không gian số thống nhất.
            </h2>
            <p className="mt-3 text-sm text-indigo-100 leading-relaxed">
              Học tập đa phương thức với Bài giảng theo Chương, Phòng học Video trực tiếp, Thi Trắc nghiệm tự chấm, Chứng chỉ PDF và Trợ giảng ảo AI.
            </p>
          </div>

          <div className="rounded-2xl bg-white/10 p-4 backdrop-blur border border-white/15">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
              Tính năng nổi bật
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-white/90">
              <li>• Phòng học trực tiếp WebRTC & Điểm danh tự động</li>
              <li>• Thi Trắc nghiệm đếm ngược, Sổ điểm Excel & Chứng chỉ PDF</li>
              <li>• Thảo luận Q&A thời gian thực (Socket.io) & Trợ giảng AI</li>
            </ul>
          </div>
        </div>

        {/* Cột phải Form đăng nhập */}
        <div className="lg:col-span-7 p-6 sm:p-10">
          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-slate-900">Đăng nhập hệ thống</h1>
            <p className="mt-1 text-sm text-slate-500">
              Nhập thông tin tài khoản của bạn để tiếp tục học tập và giảng dạy.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
                Địa chỉ Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ten.cua.ban@classroom.edu.vn"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                  Mật khẩu
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  Quên mật khẩu (OTP)?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
            </button>
          </form>

          {/* Hộp chọn nhanh tài khoản mẫu phục vụ kiểm thử */}
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Tài khoản mẫu kiểm thử nhanh (Mật khẩu: 123456)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="flex flex-col items-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-indigo-400 hover:shadow-sm transition"
                >
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${acc.badge}`}>
                    {acc.label}
                  </span>
                  <span className="mt-1 text-xs text-slate-600 truncate w-full">{acc.email}</span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            Chưa có tài khoản?{' '}
            <Link to="/register" className="font-bold text-indigo-600 hover:underline">
              Đăng ký tài khoản mới
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
