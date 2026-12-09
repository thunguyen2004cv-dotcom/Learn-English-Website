import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  Layers,
  Lock,
  Unlock,
  Plus,
  Edit3,
  Trash2,
  Search,
  ShieldAlert,
  Eye,
  EyeOff,
  BarChart3,
  History,
  UserCheck,
  UserX,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  formatDate,
  formatDateTime,
  getRoleBadgeClass,
  getRoleLabel,
} from '../../utils/helpers';

const AdminDashboard = () => {
  const { user: currentAdmin } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'categories' | 'courses' | 'logs'
  const [stats, setStats] = useState(null);

  // Quản lý Người dùng
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [teacherStatusFilter, setTeacherStatusFilter] = useState('');

  // Quản lý Danh mục
  const [categories, setCategories] = useState([]);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCatId, setEditingCatId] = useState(null);

  // Quản lý Khóa học toàn hệ thống
  const [allCourses, setAllCourses] = useState([]);

  // Nhật ký hệ thống (Audit Logs)
  const [auditLogs, setAuditLogs] = useState([]);
  const [logPage, setLogPage] = useState(1);
  const [logPagination, setLogPagination] = useState(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await axiosClient.get('/admin/stats');
      setStats(res.data);
    } catch {
      // ignore
    }
  }, []);

  const loadUsers = useCallback(async () => {
    try {
      const params = {};
      if (userSearch.trim()) params.search = userSearch.trim();
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;
      if (teacherStatusFilter) params.teacherStatus = teacherStatusFilter;
      const res = await axiosClient.get('/admin/users', { params });
      setUsers(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [userSearch, roleFilter, statusFilter, teacherStatusFilter, showToast]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await axiosClient.get('/categories');
      setCategories(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  const loadAllCourses = useCallback(async () => {
    try {
      const res = await axiosClient.get('/admin/courses');
      setAllCourses(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  const loadAuditLogs = useCallback(async (page = 1) => {
    try {
      const res = await axiosClient.get('/admin/audit-logs', {
        params: { page, limit: 15 },
      });
      setAuditLogs(res.data || []);
      setLogPagination(res.pagination || null);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadStats();
    loadCategories();
    loadAllCourses();
    loadAuditLogs(logPage);
  }, [loadStats, loadCategories, loadAllCourses, loadAuditLogs, logPage]);

  useEffect(() => {
    if (activeTab === 'users') {
      loadUsers();
      loadStats();
    } else if (activeTab === 'categories') {
      loadCategories();
      loadStats();
    } else if (activeTab === 'courses') {
      loadAllCourses();
      loadStats();
    } else if (activeTab === 'logs') {
      loadAuditLogs(logPage);
    }
  }, [activeTab, loadUsers, loadCategories, loadAllCourses, loadAuditLogs, loadStats, logPage]);

  const handleToggleLock = async (targetUser) => {
    try {
      const res = await axiosClient.patch(`/admin/users/${targetUser._id}/toggle-lock`);
      showToast(res.message, 'success');
      loadUsers();
      loadStats();
      loadAuditLogs(logPage);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleTeacherApproval = async (targetUser, status) => {
    try {
      const res = await axiosClient.patch(
        `/admin/users/${targetUser._id}/teacher-approval`,
        { status }
      );
      showToast(res.message, 'success');
      loadUsers();
      loadStats();
      loadAuditLogs(logPage);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      if (editingCatId) {
        const res = await axiosClient.put(`/categories/${editingCatId}`, {
          name: catName,
          description: catDesc,
        });
        showToast(res.message, 'success');
      } else {
        const res = await axiosClient.post('/categories', {
          name: catName,
          description: catDesc,
        });
        showToast(res.message, 'success');
      }
      setCatName('');
      setCatDesc('');
      setEditingCatId(null);
      loadCategories();
      loadAllCourses();
      loadStats();
      loadAuditLogs(logPage);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Xóa danh mục "${cat.name}"?`)) return;
    try {
      const res = await axiosClient.delete(`/categories/${cat._id}`);
      showToast(res.message, 'success');
      loadCategories();
      loadStats();
      loadAuditLogs(logPage);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleCoursePublish = async (course) => {
    try {
      const res = await axiosClient.put(`/courses/${course._id}`, {
        isPublished: !course.isPublished,
      });
      showToast(res.message, 'success');
      loadAllCourses();
      loadStats();
      loadAuditLogs(logPage);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteCourseAdmin = async (course) => {
    if (
      !window.confirm(
        `Quản trị viên xác nhận xóa vĩnh viễn khóa học "${course.title}" (${course.code})?`
      )
    )
      return;
    try {
      const res = await axiosClient.delete(`/courses/${course._id}`);
      showToast(res.message, 'success');
      loadAllCourses();
      loadCategories();
      loadStats();
      loadAuditLogs(logPage);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const maxCatCount = Math.max(
    1,
    ...(stats?.charts?.coursesByCategory || []).map((c) => c.count)
  );
  const maxScoreBucket = Math.max(
    1,
    ...(stats?.charts?.scoreDistribution || []).map((b) => b.count)
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Trung tâm Quản trị & Phân tích Hệ thống (Admin Panel)
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Phê duyệt Giảng viên, quản lý tài khoản (Khóa/Mở khóa), danh mục, biểu đồ học tập và nhật ký Audit Logs
        </p>
      </div>

      {/* Thẻ thống kê tổng quan */}
      {stats && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <p className="text-xs font-semibold text-slate-500">Tổng người dùng</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">{stats.totalUsers}</p>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500">
                {stats.teachersCount} GV • {stats.studentsCount} SV
                {stats.pendingTeachersCount > 0 && (
                  <span className="ml-1 font-bold text-amber-600">
                    ({stats.pendingTeachersCount} chờ duyệt)
                  </span>
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <p className="text-xs font-semibold text-slate-500">Tài khoản khóa</p>
              <p className="mt-1 text-2xl font-extrabold text-rose-600">
                {stats.lockedUsersCount}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500">Kiểm soát truy cập tức thì</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <p className="text-xs font-semibold text-slate-500">Khóa học & Quiz</p>
              <p className="mt-1 text-2xl font-extrabold text-indigo-600">
                {stats.coursesCount} lớp
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500">
                {stats.quizzesCount || 0} đề Quiz • {stats.liveSessionsCount || 0} phòng Live
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <p className="text-xs font-semibold text-slate-500">Ghi danh & Nộp bài</p>
              <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                {stats.enrollmentsCount}
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-slate-500">
                {stats.submissionsCount} bài nộp • {stats.discussionsCount || 0} thảo luận
              </p>
            </div>
          </div>

          {/* BIỂU ĐỒ THỐNG KÊ HỌC TẬP (LEARNING ANALYTICS CHARTS) */}
          {stats.charts && (
            <div className="mt-6 grid gap-6 lg:grid-cols-3">
              {/* Biểu đồ 1: Phân bố khóa học theo danh mục */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-700 mb-4">
                  <BarChart3 className="h-4 w-4 text-indigo-600" />
                  Khóa học theo Danh mục
                </div>
                <div className="space-y-3">
                  {stats.charts.coursesByCategory.map((item) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-700 truncate">{item.name}</span>
                        <span className="font-bold text-indigo-600">{item.count}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-600"
                          style={{ width: `${(item.count / maxCatCount) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Biểu đồ 2: Tiến độ học tập toàn hệ thống */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-700 mb-4">
                  <BarChart3 className="h-4 w-4 text-emerald-600" />
                  Tiến độ Chuyên cần Sinh viên
                </div>
                <div className="space-y-3 text-xs">
                  <div className="rounded-xl bg-emerald-50 p-3 flex items-center justify-between">
                    <span className="font-semibold text-emerald-900">
                      Hoàn thành 100% (Cấp chứng chỉ)
                    </span>
                    <span className="text-base font-extrabold text-emerald-700">
                      {stats.charts.progressDistribution.completed}
                    </span>
                  </div>
                  <div className="rounded-xl bg-indigo-50 p-3 flex items-center justify-between">
                    <span className="font-semibold text-indigo-900">
                      Đang học tích cực (40% - 99%)
                    </span>
                    <span className="text-base font-extrabold text-indigo-700">
                      {stats.charts.progressDistribution.inProgress}
                    </span>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-3 flex items-center justify-between">
                    <span className="font-semibold text-amber-900">
                      Cần nhắc nhở tiến độ (&lt; 40%)
                    </span>
                    <span className="text-base font-extrabold text-amber-700">
                      {stats.charts.progressDistribution.atRisk}
                    </span>
                  </div>
                </div>
              </div>

              {/* Biểu đồ 3: Phổ điểm đánh giá bài tập */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-700 mb-4">
                  <BarChart3 className="h-4 w-4 text-amber-600" />
                  Phổ điểm Đánh giá Bài tập
                </div>
                <div className="space-y-3">
                  {stats.charts.scoreDistribution.map((b) => (
                    <div key={b.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-700">{b.label}</span>
                        <span className="font-bold text-emerald-700">{b.count} bài</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${(b.count / maxScoreBucket) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Chuyển Tab Quản trị (Vuốt ngang mượt trên điện thoại) */}
      <div className="mt-7 flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
            activeTab === 'users'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" />
          Người dùng & Duyệt GV ({users.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('categories')}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
            activeTab === 'categories'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Layers className="h-4 w-4 shrink-0" />
          Quản lý Danh mục ({categories.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('courses')}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
            activeTab === 'courses'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="h-4 w-4 shrink-0" />
          Toàn bộ Khóa học ({allCourses.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
            activeTab === 'logs'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <History className="h-4 w-4 shrink-0" />
          Nhật ký Hệ thống (Audit Logs)
        </button>
      </div>

      {/* TAB 1: QUẢN LÝ NGƯỜI DÙNG & PHÊ DUYỆT GIẢNG VIÊN */}
      {activeTab === 'users' && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:flex gap-2.5 sm:gap-3">
            <div className="relative sm:col-span-2 lg:flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Tìm người dùng theo họ tên hoặc địa chỉ email..."
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Tất cả vai trò</option>
              <option value="admin">Quản trị viên</option>
              <option value="teacher">Giảng viên</option>
              <option value="student">Sinh viên</option>
            </select>

            <select
              value={teacherStatusFilter}
              onChange={(e) => setTeacherStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Trạng thái duyệt GV</option>
              <option value="pending">GV đang chờ duyệt</option>
              <option value="approved">GV đã phê duyệt</option>
              <option value="rejected">GV bị từ chối</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Tất cả trạng thái khóa</option>
              <option value="active">Đang hoạt động</option>
              <option value="locked">Đang bị khóa</option>
            </select>
          </div>

          {/* Danh sách dạng Thẻ cho Điện thoại (Mobile < md) */}
          <div className="md:hidden divide-y divide-slate-100">
            {users.map((u) => {
              const isSelf = String(u._id) === String(currentAdmin?._id);
              return (
                <div key={u._id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-slate-900">{u.fullName}</p>
                      <p className="truncate text-xs text-slate-500">{u.email}</p>
                    </div>
                    {u.isLocked ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                        <ShieldAlert className="h-3 w-3" />
                        Đã khóa
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        Hoạt động
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getRoleBadgeClass(
                          u.role
                        )}`}
                      >
                        {getRoleLabel(u.role)}
                      </span>
                      {u.role === 'teacher' && u.teacherStatus === 'pending' && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          Chờ duyệt
                        </span>
                      )}
                      {u.role === 'teacher' && u.teacherStatus === 'rejected' && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                          Đã từ chối
                        </span>
                      )}
                    </div>
                    <span className="text-slate-400">Tham gia: {formatDate(u.createdAt)}</span>
                  </div>

                  {!isSelf && (
                    <div className="flex items-center gap-2 pt-1">
                      {u.role === 'teacher' && u.teacherStatus === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleTeacherApproval(u, 'approved')}
                            className="inline-flex flex-1 whitespace-nowrap justify-center items-center gap-1 rounded-xl bg-indigo-600 px-2.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                          >
                            <UserCheck className="h-3.5 w-3.5 shrink-0" />
                            Duyệt GV
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTeacherApproval(u, 'rejected')}
                            className="inline-flex flex-1 whitespace-nowrap justify-center items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                          >
                            <UserX className="h-3.5 w-3.5 shrink-0" />
                            Từ chối
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleLock(u)}
                        className={`inline-flex flex-1 whitespace-nowrap justify-center items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                          u.isLocked
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        {u.isLocked ? (
                          <>
                            <Unlock className="h-3.5 w-3.5 shrink-0" />
                            Mở khóa
                          </>
                        ) : (
                          <>
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                            {u.role === 'teacher' && u.teacherStatus === 'pending'
                              ? 'Khóa'
                              : 'Khóa tài khoản'}
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bảng Người dùng đầy đủ cho Laptop / Tablet (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 whitespace-nowrap">
                <tr>
                  <th className="px-6 py-3.5">Người dùng</th>
                  <th className="px-6 py-3.5">Vai trò & Xét duyệt</th>
                  <th className="px-6 py-3.5">Ngày tham gia</th>
                  <th className="px-6 py-3.5">Trạng thái</th>
                  <th className="px-6 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = String(u._id) === String(currentAdmin?._id);
                  return (
                    <tr key={u._id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${getRoleBadgeClass(
                              u.role
                            )}`}
                          >
                            {getRoleLabel(u.role)}
                          </span>
                          {u.role === 'teacher' && u.teacherStatus === 'pending' && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                              Chờ duyệt
                            </span>
                          )}
                          {u.role === 'teacher' && u.teacherStatus === 'rejected' && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                              Đã từ chối
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="px-6 py-4">
                        {u.isLocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Đã khóa
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            Hoạt động
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {isSelf ? (
                          <span className="text-xs italic text-slate-400">Tài khoản hiện tại</span>
                        ) : (
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {u.role === 'teacher' && u.teacherStatus === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleTeacherApproval(u, 'approved')}
                                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Duyệt GV
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTeacherApproval(u, 'rejected')}
                                  className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                                >
                                  <UserX className="h-3.5 w-3.5" />
                                  Từ chối
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => handleToggleLock(u)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                u.isLocked
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                              }`}
                            >
                              {u.isLocked ? (
                                <>
                                  <Unlock className="h-3.5 w-3.5" />
                                  Mở khóa
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5" />
                                  Khóa
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: QUẢN LÝ DANH MỤC KHÓA HỌC */}
      {activeTab === 'categories' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <form
              onSubmit={handleSaveCategory}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm"
            >
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Plus className="h-5 w-5 text-indigo-600" />
                {editingCatId ? 'Cập nhật danh mục khóa học' : 'Thêm danh mục khóa học mới'}
              </h2>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Tên danh mục *
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="VD: An toàn thông tin mạng"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Mô tả danh mục
                </label>
                <textarea
                  rows={3}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Mô tả lĩnh vực đào tạo của danh mục này..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 transition"
                >
                  {editingCatId ? 'Lưu cập nhật' : 'Tạo danh mục'}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName('');
                      setCatDesc('');
                    }}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Hủy
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">
                Danh mục trên hệ thống ({categories.length})
              </h2>
              {categories.map((cat) => (
                <div
                  key={cat._id}
                  className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">{cat.name}</p>
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                        {cat.courseCount || 0} khóa học
                      </span>
                    </div>
                    {cat.description && (
                      <p className="mt-1 text-xs text-slate-500">{cat.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat._id);
                        setCatName(cat.name);
                        setCatDesc(cat.description || '');
                      }}
                      className="rounded-lg p-2 text-slate-500 hover:bg-white hover:text-indigo-600"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: QUẢN LÝ TOÀN BỘ KHÓA HỌC */}
      {activeTab === 'courses' && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          {/* Giao diện thẻ Khóa học cho Điện thoại (Mobile < md) */}
          <div className="md:hidden divide-y divide-slate-100">
            {allCourses.map((c) => (
              <div key={c._id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/courses/${c._id}`}
                    className="text-sm font-extrabold text-slate-900 hover:text-indigo-600"
                  >
                    [{c.code}] {c.title}
                  </Link>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      c.isPublished
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {c.isPublished ? 'Đang mở' : 'Tạm ẩn'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-indigo-700">
                  {c.category?.name || '—'} • GV: {c.teacher?.fullName}
                </p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-slate-500">
                    {c.studentCount || 0} SV • {c.materialsCount || 0} bài •{' '}
                    {c.assignmentCount || 0} BT • {c.quizCount || 0} Quiz
                  </span>
                  <div className="inline-flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleCoursePublish(c)}
                      title={c.isPublished ? 'Tạm ẩn khóa học' : 'Mở lại khóa học'}
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                    >
                      {c.isPublished ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4 text-emerald-600" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCourseAdmin(c)}
                      title="Xóa khóa học"
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 whitespace-nowrap">
                <tr>
                  <th className="px-6 py-3.5">Khóa học</th>
                  <th className="px-6 py-3.5">Danh mục</th>
                  <th className="px-6 py-3.5">Giảng viên</th>
                  <th className="px-6 py-3.5">Quy mô</th>
                  <th className="px-6 py-3.5">Trạng thái</th>
                  <th className="px-6 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allCourses.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <Link
                        to={`/courses/${c._id}`}
                        className="font-bold text-slate-900 hover:text-indigo-600"
                      >
                        [{c.code}] {c.title}
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-indigo-700">
                      {c.category?.name || '—'}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-600">{c.teacher?.fullName}</td>
                    <td className="px-6 py-4 text-xs text-slate-600">
                      {c.studentCount || 0} SV • {c.materialsCount || 0} bài •{' '}
                      {c.assignmentCount || 0} BT • {c.quizCount || 0} Quiz
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          c.isPublished
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {c.isPublished ? 'Đang mở' : 'Tạm ẩn'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleCoursePublish(c)}
                          title={c.isPublished ? 'Tạm ẩn khóa học' : 'Mở lại khóa học'}
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                        >
                          {c.isPublished ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4 text-emerald-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCourseAdmin(c)}
                          title="Xóa khóa học"
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: NHẬT KÝ HOẠT ĐỘNG HỆ THỐNG (AUDIT LOGS) */}
      {activeTab === 'logs' && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Nhật ký Hoạt động Quản trị & Bảo mật (Audit Logs)
              </h2>
              <p className="text-xs text-slate-500">
                Ghi nhận tự động các thao tác nhạy cảm trên toàn nền tảng
              </p>
            </div>
            {logPagination && (
              <div className="flex items-center gap-2 text-xs self-start sm:self-auto">
                <button
                  type="button"
                  disabled={logPage <= 1}
                  onClick={() => setLogPage((p) => p - 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold disabled:opacity-40"
                >
                  Trước
                </button>
                <span className="font-semibold text-slate-600 whitespace-nowrap">
                  Trang {logPagination.page} / {logPagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={logPage >= logPagination.totalPages}
                  onClick={() => setLogPage((p) => p + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-bold disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            )}
          </div>

          {/* Giao diện thẻ Audit Logs cho Điện thoại (Mobile < md) */}
          <div className="md:hidden divide-y divide-slate-100">
            {auditLogs.map((log) => (
              <div key={log._id} className="p-4 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono font-bold text-indigo-700">
                    {log.action}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
                <p className="font-bold text-slate-900">
                  {log.actorName}{' '}
                  {log.targetName ? (
                    <span className="font-semibold text-slate-600">→ {log.targetName}</span>
                  ) : null}
                </p>
                {log.details && <p className="text-slate-600">{log.details}</p>}
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 whitespace-nowrap">
                <tr>
                  <th className="px-6 py-3.5">Thời gian</th>
                  <th className="px-6 py-3.5">Người thực hiện</th>
                  <th className="px-6 py-3.5">Hành động</th>
                  <th className="px-6 py-3.5">Đối tượng</th>
                  <th className="px-6 py-3.5">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {auditLogs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-6 py-3.5 font-bold text-slate-900">{log.actorName}</td>
                    <td className="px-6 py-3.5">
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono font-bold text-indigo-700">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-slate-700">
                      {log.targetName}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
