import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  BookOpen,
  Users,
  ClipboardList,
  Edit3,
  Trash2,
  Settings,
  X,
  KeyRound,
  AlertTriangle,
  Star,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_COURSE_THUMBNAIL } from '../../utils/helpers';

const INITIAL_FORM = {
  title: '',
  code: '',
  category: '',
  thumbnail: '',
  description: '',
  isPublished: true,
  inviteCode: '',
  maxStudents: 0,
  requiresApproval: false,
  sequentialLearning: false,
};

const TeacherDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [courseRes, catRes] = await Promise.all([
        axiosClient.get('/courses/my-teaching'),
        axiosClient.get('/categories'),
      ]);
      setCourses(courseRes.data || []);
      setCategories(catRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreateModal = () => {
    setEditingCourse(null);
    setForm({
      ...INITIAL_FORM,
      category: categories[0]?._id || '',
    });
    setModalOpen(true);
  };

  const openEditModal = (course) => {
    setEditingCourse(course);
    setForm({
      title: course.title,
      code: course.code,
      category: course.category?._id || course.category || '',
      thumbnail: course.thumbnail || '',
      description: course.description,
      isPublished: course.isPublished,
      inviteCode: course.inviteCode || '',
      maxStudents: course.maxStudents || 0,
      requiresApproval: Boolean(course.requiresApproval),
      sequentialLearning: Boolean(course.sequentialLearning),
    });
    setModalOpen(true);
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingCourse) {
        const res = await axiosClient.put(`/courses/${editingCourse._id}`, form);
        showToast(res.message, 'success');
      } else {
        const res = await axiosClient.post('/courses', form);
        showToast(res.message, 'success');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCourse = async (course) => {
    const ok = window.confirm(
      `Bạn có chắc chắn muốn xóa lớp học "${course.title}" (${course.code})? Toàn bộ học liệu, bài tập, Quiz và bài nộp thuộc lớp này cũng sẽ bị xóa.`
    );
    if (!ok) return;

    try {
      const res = await axiosClient.delete(`/courses/${course._id}`);
      showToast(res.message, 'success');
      fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const totalStudents = courses.reduce((sum, c) => sum + (c.studentCount || 0), 0);
  const totalAssignments = courses.reduce(
    (sum, c) => sum + (c.assignmentCount || 0) + (c.quizCount || 0),
    0
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Cảnh báo nếu Giảng viên mới đăng ký đang chờ Admin phê duyệt */}
      {user?.teacherStatus === 'pending' && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <p className="font-extrabold">Hồ sơ Giảng viên đang chờ Quản trị viên phê duyệt</p>
            <p className="mt-0.5 text-xs">
              Sau khi Quản trị viên xét duyệt hồ sơ của bạn trên Admin Panel, bạn sẽ được cấp quyền khởi tạo lớp học trực tuyến mới.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Quản lý Giảng dạy — {user?.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Quản lý đề cương theo Chương, tạo đề Trắc nghiệm AI, mở Phòng học trực tiếp, chấm điểm và xuất Sổ điểm Excel
          </p>
        </div>

        <button
          type="button"
          disabled={user?.teacherStatus === 'pending'}
          onClick={openCreateModal}
          className="inline-flex w-full sm:w-auto justify-center items-center gap-2 self-start rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 transition"
        >
          <Plus className="h-4 w-4" />
          Tạo lớp học mới
        </button>
      </div>

      {/* Thống kê nhanh của giảng viên */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Lớp học phụ trách</p>
            <p className="text-2xl font-extrabold text-slate-900">{courses.length}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Tổng sinh viên chính thức</p>
            <p className="text-2xl font-extrabold text-slate-900">{totalStudents}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Bài tập & Đề Trắc nghiệm</p>
            <p className="text-2xl font-extrabold text-slate-900">{totalAssignments}</p>
          </div>
        </div>
      </div>

      {/* Danh sách khóa học của giảng viên */}
      <div className="mt-8">
        <h2 className="text-lg font-extrabold text-slate-900 mb-4">Danh sách lớp học của tôi</h2>
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-bold text-slate-800">
              Bạn chưa khởi tạo khóa học nào
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Nhấn nút &ldquo;Tạo lớp học mới&rdquo; để bắt đầu đăng tải học liệu và đón sinh viên ghi danh.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <div
                key={course._id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="relative h-40 bg-slate-100">
                  <img
                    src={course.thumbnail || DEFAULT_COURSE_THUMBNAIL}
                    alt={course.title}
                    onError={(e) => {
                      e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
                    }}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-bold text-white">
                      {course.code}
                    </span>
                    <span
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                        course.isPublished
                          ? 'bg-emerald-500 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {course.isPublished ? 'Đang mở' : 'Tạm ẩn'}
                    </span>
                    {course.inviteCode && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/95 px-2 py-1 text-[11px] font-bold text-white">
                        <KeyRound className="h-3 w-3" />
                        {course.inviteCode}
                      </span>
                    )}
                  </div>

                  {course.pendingEnrollmentCount > 0 && (
                    <div className="absolute bottom-3 left-3 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-white shadow">
                      {course.pendingEnrollmentCount} SV chờ duyệt
                    </div>
                  )}

                  {course.averageRating > 0 && (
                    <div className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2 py-1 text-xs font-bold text-amber-300">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {course.averageRating}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-indigo-600">
                    {course.category?.name || 'Chưa phân loại'}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-slate-900 line-clamp-2">
                    {course.title}
                  </h3>
                  <p className="mt-2 text-xs text-slate-500 line-clamp-2">{course.description}</p>

                  <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs font-medium text-slate-600">
                    <span>{course.materialsCount || 0} bài</span>
                    <span>•</span>
                    <span>{course.assignmentCount || 0} BT</span>
                    <span>•</span>
                    <span>{course.quizCount || 0} Quiz</span>
                    <span>•</span>
                    <span>{course.studentCount || 0} SV</span>
                  </div>

                  <div className="mt-auto pt-4">
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <Link
                        to={`/teacher/courses/${course._id}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        Quản lý & Sổ điểm
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEditModal(course)}
                        title="Chỉnh sửa thông tin lớp"
                        className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCourse(course)}
                        title="Xóa lớp học"
                        className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Tạo / Sửa Khóa học */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl rounded-3xl bg-white p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900">
                {editingCourse ? 'Chỉnh sửa thông tin lớp học' : 'Tạo lớp học trực tuyến mới'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Tên khóa học *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="VD: Lập trình Web Nâng cao"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Mã lớp *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                    }
                    placeholder="WEB302"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm uppercase focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Danh mục khóa học *
                </label>
                <select
                  required
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">-- Chọn danh mục --</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Thiết lập lớp học nâng cao */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-slate-50 border border-slate-200 p-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    Mã tham gia lớp (Để trống nếu mở tự do)
                  </label>
                  <input
                    type="text"
                    value={form.inviteCode}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, inviteCode: e.target.value.toUpperCase() }))
                    }
                    placeholder="VD: REACT2026"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono uppercase focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    Sĩ số tối đa (0 = Không giới hạn)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.maxStudents}
                    onChange={(e) => setForm((p) => ({ ...p, maxStudents: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Ảnh bìa (URL tùy chọn)
                </label>
                <input
                  type="url"
                  value={form.thumbnail}
                  onChange={(e) => setForm((p) => ({ ...p, thumbnail: e.target.value }))}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Mô tả đề cương khóa học *
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Giới thiệu mục tiêu học tập, kiến thức đạt được..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPublished}
                    onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Hiển thị công khai lớp học trên trang chủ
                </label>

                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.requiresApproval}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, requiresApproval: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Yêu cầu Giảng viên xét duyệt khi sinh viên đăng ký ghi danh
                </label>

                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.sequentialLearning}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, sequentialLearning: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Bắt buộc học tuần tự (hoàn thành bài trước mới mở khóa bài tiếp theo)
                </label>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? 'Đang lưu...' : editingCourse ? 'Lưu cập nhật' : 'Tạo lớp học'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherDashboard;
