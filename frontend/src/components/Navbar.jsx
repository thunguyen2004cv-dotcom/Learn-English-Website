import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  BookOpen,
  LayoutDashboard,
  ShieldCheck,
  Award,
  LogOut,
  Menu,
  X,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getRoleBadgeClass, getRoleLabel } from '../utils/helpers';
import NotificationBell from './NotificationBell';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    showToast('Đã đăng xuất khỏi hệ thống.', 'info');
    navigate('/login');
  };

  const getDashboardLink = () => {
    if (!user) return '/';
    if (user.role === 'admin') return '/admin';
    if (user.role === 'teacher') return '/teacher';
    return '/student';
  };

  const getDashboardText = () => {
    if (!user) return '';
    if (user.role === 'admin') return 'Quản trị hệ thống';
    if (user.role === 'teacher') return 'Quản lý giảng dạy';
    return 'Khóa học của tôi';
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm group-hover:bg-indigo-700 transition">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Edu<span className="text-indigo-600">Class</span>
            </span>
            <span className="hidden sm:block text-[11px] font-medium text-slate-500 -mt-1">
              Lớp học Trực tuyến
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 lg:px-3.5 py-2 text-xs lg:text-sm font-semibold transition ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            Khám phá khóa học
          </NavLink>

          <NavLink
            to="/verify-certificate"
            className={({ isActive }) =>
              `flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 lg:px-3.5 py-2 text-xs lg:text-sm font-semibold transition ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <Award className="h-4 w-4 shrink-0" />
            Tra cứu Chứng chỉ
          </NavLink>

          {isAuthenticated && (
            <NavLink
              to={getDashboardLink()}
              className={({ isActive }) =>
                `flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 lg:px-3.5 py-2 text-xs lg:text-sm font-semibold transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {user.role === 'admin' ? (
                <ShieldCheck className="h-4 w-4 shrink-0" />
              ) : (
                <LayoutDashboard className="h-4 w-4 shrink-0" />
              )}
              {getDashboardText()}
            </NavLink>
          )}
        </nav>

        {/* Unified Right Actions (Single NotificationBell instance for both Laptop & Mobile) */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {isAuthenticated && <NotificationBell />}

          {isAuthenticated ? (
            <div className="hidden md:flex items-center gap-2">
              <Link
                to="/profile"
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 lg:px-3 py-1.5 hover:bg-slate-100 transition"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  {user.fullName?.charAt(0)?.toUpperCase() || 'U'}
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold text-slate-800 max-w-[115px] lg:max-w-[150px] truncate">
                    {user.fullName}
                  </p>
                  <span
                    className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-tight ${getRoleBadgeClass(
                      user.role
                    )}`}
                  >
                    {getRoleLabel(user.role)}
                    {user.role === 'teacher' && user.teacherStatus === 'pending'
                      ? ' • Chờ duyệt'
                      : ''}
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Đăng xuất"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 px-2.5 lg:px-3 py-2 text-sm font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden xl:inline">Đăng xuất</span>
              </button>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Link
                to="/login"
                className="whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="whitespace-nowrap rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition"
              >
                Đăng ký ngay
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Mở menu điều hướng"
            className="md:hidden rounded-xl border border-slate-200 bg-slate-50/70 p-2 text-slate-700 hover:bg-slate-100 transition"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 shadow-lg space-y-2">
          {isAuthenticated && (
            <Link
              to="/profile"
              onClick={() => setMobileOpen(false)}
              className="mb-3 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-extrabold text-white">
                {user.fullName?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-slate-900">{user.fullName}</p>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
              <span
                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getRoleBadgeClass(
                  user.role
                )}`}
              >
                {getRoleLabel(user.role)}
              </span>
            </Link>
          )}

          <NavLink
            to="/"
            end
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
              }`
            }
          >
            <BookOpen className="h-4 w-4 text-indigo-600" />
            Khám phá khóa học
          </NavLink>

          <NavLink
            to="/verify-certificate"
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
              }`
            }
          >
            <Award className="h-4 w-4 text-indigo-600" />
            Tra cứu Chứng chỉ
          </NavLink>

          {isAuthenticated ? (
            <>
              <NavLink
                to={getDashboardLink()}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                <LayoutDashboard className="h-4 w-4 text-indigo-600" />
                {getDashboardText()}
              </NavLink>
              <NavLink
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                <UserCircle2 className="h-4 w-4 text-indigo-600" />
                Chỉnh sửa hồ sơ & mật khẩu
              </NavLink>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Đăng xuất tài khoản
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl border border-slate-200 py-2.5 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl bg-indigo-600 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
