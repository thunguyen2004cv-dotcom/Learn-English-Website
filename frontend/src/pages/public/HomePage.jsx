import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Sparkles,
  BookOpen,
  ShieldCheck,
  Award,
  Layers,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import CourseCard from '../../components/CourseCard';
import { useAuth } from '../../context/AuthContext';

const HomePage = () => {
  const { user, isAuthenticated } = useAuth();
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosClient
      .get('/categories')
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedCategory) params.category = selectedCategory;
      if (searchQuery) params.search = searchQuery;
      const res = await axiosClient.get('/courses', { params });
      setCourses(res.data || []);
    } catch {
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchQuery]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
  };

  return (
    <div className="pb-16">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-20">
          <div className="grid items-center gap-8 lg:gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7 min-w-0">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-semibold text-indigo-200">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span className="truncate">Hệ thống Lớp học Trực tuyến — MERN Stack</span>
              </div>
              <h1 className="mt-4 sm:mt-5 text-2xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl leading-tight">
                Nền tảng học tập số hiện đại dành cho{' '}
                <span className="text-indigo-300">Giảng viên & Sinh viên</span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
                Ghi danh lớp học trực tuyến, học theo Chương bài bản, tham gia Phòng học Video trực tiếp, làm Trắc nghiệm tự chấm, hỏi đáp cùng Trợ giảng AI và nhận Chứng chỉ PDF xác thực.
              </p>

              {/* Thanh tìm kiếm */}
              <form
                onSubmit={handleSearchSubmit}
                className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl"
              >
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Tìm theo tên môn học hoặc mã lớp (VD: WEB301, React, Python)..."
                    className="w-full rounded-xl bg-white py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-500 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-400 transition"
                >
                  Tìm khóa học
                </button>
              </form>

              {!isAuthenticated && (
                <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span>Bắt đầu ngay:</span>
                  <Link
                    to="/login"
                    className="rounded-lg bg-white/10 px-3 py-1.5 font-semibold text-white hover:bg-white/20 transition"
                  >
                    Đăng nhập tài khoản mẫu
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-lg border border-white/20 px-3 py-1.5 font-semibold text-white hover:bg-white/10 transition"
                  >
                    Tạo tài khoản mới
                  </Link>
                </div>
              )}
              {isAuthenticated && (
                <div className="mt-5">
                  <Link
                    to={
                      user.role === 'admin'
                        ? '/admin'
                        : user.role === 'teacher'
                        ? '/teacher'
                        : '/student'
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-xs font-bold text-white hover:bg-white/25 transition"
                  >
                    Đi tới bảng điều khiển của {user.fullName} →
                  </Link>
                </div>
              )}
            </div>

            {/* Khối điểm nhấn kỹ thuật */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-2.5 sm:gap-3.5">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 sm:p-5 backdrop-blur">
                <BookOpen className="h-6 w-6 sm:h-7 sm:w-7 text-indigo-300" />
                <h3 className="mt-2.5 sm:mt-3 text-xs sm:text-sm font-bold">Lộ trình Chương & Live</h3>
                <p className="mt-1 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                  Bài giảng PDF/Video/Markdown theo chương, kết hợp Phòng học trực tiếp & điểm danh tự động.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 sm:p-5 backdrop-blur">
                <Award className="h-6 w-6 sm:h-7 sm:w-7 text-emerald-300" />
                <h3 className="mt-2.5 sm:mt-3 text-xs sm:text-sm font-bold">Quiz, Sổ điểm & Chứng chỉ</h3>
                <p className="mt-1 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                  Thi trắc nghiệm đếm ngược tự chấm, xuất sổ điểm Excel và cấp Chứng chỉ PDF điện tử.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 sm:p-5 backdrop-blur">
                <Layers className="h-6 w-6 sm:h-7 sm:w-7 text-amber-300" />
                <h3 className="mt-2.5 sm:mt-3 text-xs sm:text-sm font-bold">Thảo luận & Trợ giảng AI</h3>
                <p className="mt-1 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                  Diễn đàn Q&A thời gian thực qua Socket.io cùng Trợ giảng AI giải đáp học liệu 24/7.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 sm:p-5 backdrop-blur">
                <ShieldCheck className="h-6 w-6 sm:h-7 sm:w-7 text-rose-300" />
                <h3 className="mt-2.5 sm:mt-3 text-xs sm:text-sm font-bold">Bảo mật OTP, RBAC & Audit</h3>
                <p className="mt-1 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
                  Khôi phục mật khẩu OTP, xét duyệt Giảng viên, mã tham gia lớp và Nhật ký Audit Logs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Danh mục & Danh sách Khóa học */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              Danh sách các lớp học đang mở
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Chọn danh mục chuyên ngành hoặc tìm kiếm để ghi danh vào lớp học phù hợp
            </p>
          </div>
          {(selectedCategory || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('');
                setSearchInput('');
                setSearchQuery('');
              }}
              className="self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>

        {/* Bộ lọc Danh mục (Vuốt ngang mượt trên điện thoại, tự xuống dòng trên máy tính) */}
        <div className="mt-5 flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition ${
              selectedCategory === ''
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-300'
            }`}
          >
            Tất cả danh mục
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => setSelectedCategory(cat._id)}
              className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-bold transition ${
                selectedCategory === cat._id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-300'
              }`}
            >
              {cat.name} ({cat.courseCount || 0})
            </button>
          ))}
        </div>

        {/* Lưới Khóa học */}
        {loading ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-40 rounded-xl bg-slate-200" />
                <div className="mt-4 h-4 w-3/4 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-1/2 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-bold text-slate-800">
              Không tìm thấy khóa học phù hợp
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Hãy thử từ khóa khác hoặc chọn lại danh mục tất cả khóa học.
            </p>
          </div>
        ) : (
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <CourseCard key={course._id} course={course} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default HomePage;
