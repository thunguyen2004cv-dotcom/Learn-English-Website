import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, GraduationCap, BookUser } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const RegisterPage = () => {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    bio: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) {
      showToast('Mật khẩu phải có tối thiểu 6 ký tự.', 'error');
      return;
    }
    if (form.password !== form.confirmPassword) {
      showToast('Mật khẩu xác nhận không trùng khớp.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const createdUser = await register({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        role: form.role,
        bio: form.bio,
      });
      showToast('Đăng ký tài khoản thành công!', 'success');
      navigate(createdUser.role === 'teacher' ? '/teacher' : '/student', { replace: true });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xl">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-extrabold text-slate-900">Tạo tài khoản EduClass</h1>
          <p className="mt-1 text-sm text-slate-500">
            Chọn vai trò phù hợp để bắt đầu tham gia lớp học trực tuyến
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Chọn vai trò */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-2">
              Bạn tham gia với vai trò
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, role: 'student' }))}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                  form.role === 'student'
                    ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 shrink-0">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Sinh viên</p>
                  <p className="text-[11px] text-slate-500">Ghi danh & nộp bài</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, role: 'teacher' }))}
                className={`flex items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                  form.role === 'teacher'
                    ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 shrink-0">
                  <BookUser className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Giảng viên</p>
                  <p className="text-[11px] text-slate-500">Tạo lớp & chấm điểm</p>
                </div>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
              Họ và tên
            </label>
            <input
              type="text"
              name="fullName"
              required
              value={form.fullName}
              onChange={handleChange}
              placeholder="VD: Nguyễn Lê Anh Thư"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
              Địa chỉ Email
            </label>
            <input
              type="email"
              name="email"
              required
              value={form.email}
              onChange={handleChange}
              placeholder="sinhvien@classroom.edu.vn"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
                Mật khẩu
              </label>
              <input
                type="password"
                name="password"
                required
                minLength={6}
                value={form.password}
                onChange={handleChange}
                placeholder="Ít nhất 6 ký tự"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
                Xác nhận mật khẩu
              </label>
              <input
                type="password"
                name="confirmPassword"
                required
                value={form.confirmPassword}
                onChange={handleChange}
                placeholder="Nhập lại mật khẩu"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-700 mb-1.5">
              Giới thiệu ngắn (tùy chọn)
            </label>
            <textarea
              name="bio"
              rows={2}
              value={form.bio}
              onChange={handleChange}
              placeholder="Chuyên ngành, khóa học quan tâm hoặc bộ môn giảng dạy..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
          >
            <UserPlus className="h-4 w-4" />
            {submitting ? 'Đang khởi tạo tài khoản...' : 'Đăng ký tài khoản'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-bold text-indigo-600 hover:underline">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
