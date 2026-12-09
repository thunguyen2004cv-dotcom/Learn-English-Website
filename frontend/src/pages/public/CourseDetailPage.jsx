import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  FileText,
  Video,
  BookOpenCheck,
  Users,
  ClipboardList,
  CheckCircle2,
  ArrowLeft,
  PlayCircle,
  Settings,
  Star,
  KeyRound,
  HelpCircle,
  Lock,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { DEFAULT_COURSE_THUMBNAIL, formatDate } from '../../utils/helpers';

const CourseDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [course, setCourse] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');

  // Form gửi đánh giá sao của sinh viên đã ghi danh
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadCourse = useCallback(async () => {
    setLoading(true);
    try {
      const [courseRes, revRes] = await Promise.all([
        axiosClient.get(`/courses/${id}`),
        axiosClient.get(`/courses/${id}/reviews`),
      ]);
      setCourse(courseRes.data);
      const revList = revRes.data || [];
      setReviews(revList);

      if (user) {
        const mine = revList.find((r) => String(r.student?._id) === String(user._id));
        if (mine) {
          setRatingInput(mine.rating);
          setCommentInput(mine.comment || '');
        }
      }
    } catch (err) {
      showToast(err.message, 'error');
      navigate('/');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showToast, user]);

  useEffect(() => {
    loadCourse();
  }, [loadCourse]);

  const groupedChapters = useMemo(() => {
    const map = new Map();
    (course?.materials || []).forEach((mat) => {
      const ch = mat.chapter || 'Chương 1: Kiến thức nền tảng';
      if (!map.has(ch)) map.set(ch, []);
      map.get(ch).push(mat);
    });
    return Array.from(map.entries());
  }, [course]);

  const handleEnroll = async () => {
    if (!isAuthenticated) {
      showToast('Vui lòng đăng nhập bằng tài khoản Sinh viên để ghi danh.', 'info');
      navigate('/login', { state: { from: { pathname: `/courses/${id}` } } });
      return;
    }

    setEnrolling(true);
    try {
      const res = await axiosClient.post(`/enrollments/${id}`, {
        inviteCode: inviteCodeInput,
      });
      showToast(res.message, 'success');
      if (res.data?.status === 'pending') {
        loadCourse();
      } else {
        navigate(`/student/courses/${id}`);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setEnrolling(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await axiosClient.post(`/courses/${id}/reviews`, {
        rating: ratingInput,
        comment: commentInput,
      });
      showToast(res.message, 'success');
      loadCourse();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (!course) return null;

  const isOwnerTeacher =
    user && user.role === 'teacher' && String(course.teacher?._id) === String(user._id);

  const getMaterialIcon = (type) => {
    if (type === 'pdf') return <FileText className="h-4 w-4 text-rose-600" />;
    if (type === 'video') return <Video className="h-4 w-4 text-indigo-600" />;
    return <BookOpenCheck className="h-4 w-4 text-emerald-600" />;
  };

  const getMaterialLabel = (type) => {
    if (type === 'pdf') return 'Tài liệu PDF';
    if (type === 'video') return 'Video bài giảng';
    return 'Bài đọc lý thuyết';
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại danh sách khóa học
      </Link>

      {/* Banner Khóa học */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                  Mã lớp: {course.code}
                </span>
                {course.category?.name && (
                  <span className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                    {course.category.name}
                  </span>
                )}
                {course.averageRating > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-bold text-amber-800">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    {course.averageRating} ({course.reviewCount} đánh giá)
                  </span>
                )}
                {course.sequentialLearning && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    <Lock className="h-3 w-3" />
                    Học tuần tự
                  </span>
                )}
                {course.requiresApproval && (
                  <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                    Duyệt ghi danh
                  </span>
                )}
              </div>

              <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-slate-900 leading-snug">
                {course.title}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                {course.description}
              </p>

              <div className="mt-6 flex flex-wrap gap-4 text-xs sm:text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <BookOpen className="h-4 w-4 text-indigo-600" />
                  {course.materials?.length || 0} học liệu
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ClipboardList className="h-4 w-4 text-amber-600" />
                  {course.assignmentCount || 0} bài tập
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <HelpCircle className="h-4 w-4 text-violet-600" />
                  {course.quizCount || 0} bài trắc nghiệm
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Users className="h-4 w-4 text-emerald-600" />
                  {course.studentCount || 0}
                  {course.maxStudents > 0 ? ` / ${course.maxStudents}` : ''} sinh viên
                </span>
              </div>
            </div>

            {/* Hành động theo vai trò */}
            <div
              className={`mt-7 pt-6 border-t border-slate-100 flex flex-col gap-4 ${
                course.hasInviteCode
                  ? ''
                  : 'sm:flex-row sm:items-center sm:justify-between'
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Giảng viên phụ trách</p>
                  <p className="text-sm font-bold text-slate-900">{course.teacher?.fullName}</p>
                </div>
                <p className="text-xs text-slate-500">Cập nhật: {formatDate(course.updatedAt)}</p>
              </div>

              <div className={course.hasInviteCode ? 'w-full' : 'w-full sm:w-auto'}>
                {course.isEnrolled ? (
                  <Link
                    to={`/student/courses/${course._id}`}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition"
                  >
                    <PlayCircle className="h-4 w-4 shrink-0" />
                    Vào phòng học ngay
                  </Link>
                ) : course.enrollmentStatus === 'pending' ? (
                  <span className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3 text-xs font-bold text-amber-800">
                    ⏳ Đang chờ giảng viên phê duyệt vào lớp
                  </span>
                ) : isOwnerTeacher ? (
                  <Link
                    to={`/teacher/courses/${course._id}`}
                    className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 transition"
                  >
                    <Settings className="h-4 w-4 shrink-0" />
                    Quản lý nội dung lớp học
                  </Link>
                ) : !user || user.role === 'student' ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full">
                    {course.hasInviteCode && (
                      <div className="relative w-full sm:flex-1">
                        <KeyRound className="h-4 w-4 text-slate-400 pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={inviteCodeInput}
                          onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                          placeholder="Nhập mã lớp (VD: REACT2026)"
                          className="h-11 w-full rounded-xl border border-slate-300 pl-9 pr-3 text-xs font-bold uppercase placeholder:normal-case placeholder:font-medium focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={enrolling}
                      onClick={handleEnroll}
                      className="inline-flex h-11 w-full sm:w-auto whitespace-nowrap items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      {enrolling
                        ? 'Đang xử lý...'
                        : course.requiresApproval
                        ? 'Gửi yêu cầu tham gia lớp'
                        : 'Ghi danh tham gia lớp học'}
                    </button>
                  </div>
                ) : (
                  <span className="inline-block rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-600">
                    Chế độ xem thông tin ({user.role === 'admin' ? 'Quản trị viên' : 'Giảng viên'})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="order-first lg:order-none lg:col-span-5 bg-slate-100 h-52 sm:h-64 lg:h-auto lg:min-h-[260px]">
            <img
              src={course.thumbnail || DEFAULT_COURSE_THUMBNAIL}
              alt={course.title}
              onError={(e) => {
                e.currentTarget.src = DEFAULT_COURSE_THUMBNAIL;
              }}
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Đề cương học liệu phân cấp theo Chương & Thông tin giảng viên */}
      <div className="mt-8 grid gap-6 lg:gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8 min-w-0 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              Đề cương Bài giảng theo Chương ({course.materials?.length || 0} bài học)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Sinh viên sau khi ghi danh có thể xem toàn bộ bài giảng, tham gia phòng học trực tiếp, làm Quiz và nhận Chứng chỉ hoàn thành.
            </p>

            {groupedChapters.length === 0 ? (
              <p className="mt-6 text-sm text-slate-500 italic">
                Giảng viên đang cập nhật tài liệu cho lớp học này.
              </p>
            ) : (
              <div className="mt-5 space-y-5">
                {groupedChapters.map(([chapterName, items]) => (
                  <div key={chapterName} className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-xl bg-indigo-50/70 px-4 py-2.5">
                      <span className="text-xs font-extrabold uppercase tracking-wide text-indigo-900">
                        {chapterName}
                      </span>
                      <span className="text-[11px] font-semibold text-indigo-700">
                        {items.length} bài học
                      </span>
                    </div>
                    {items.map((mat, index) => (
                      <div
                        key={mat._id || index}
                        className="flex items-start gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200 shadow-sm">
                          {getMaterialIcon(mat.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{mat.title}</span>
                            <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                              {getMaterialLabel(mat.type)}
                            </span>
                          </div>
                          {mat.description && (
                            <p className="mt-1 text-xs text-slate-500">{mat.description}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Đánh giá & Phản hồi từ Sinh viên */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                Đánh giá & Phản hồi Khóa học ({reviews.length})
              </h2>
              {course.averageRating > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-sm font-extrabold text-amber-800">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                  {course.averageRating} / 5.0
                </div>
              )}
            </div>

            {course.isEnrolled && user?.role === 'student' && (
              <form
                onSubmit={handleSubmitReview}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-slate-700">
                    Đánh giá trải nghiệm học tập của bạn
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingInput(star)}
                        className="p-0.5"
                      >
                        <Star
                          className={`h-5 w-5 ${
                            star <= ratingInput
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Chia sẻ cảm nhận về bài giảng, tài liệu và sự hỗ trợ của giảng viên..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
                </button>
              </form>
            )}

            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">Chưa có đánh giá nào cho khóa học này.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev._id}
                    className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        {rev.student?.fullName}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {rev.comment && (
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                        {rev.comment}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 min-w-0">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-extrabold text-slate-900">Thông tin Giảng viên</h3>
            <div className="mt-4 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-extrabold text-white">
                {course.teacher?.fullName?.charAt(0)?.toUpperCase() || 'G'}
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{course.teacher?.fullName}</p>
                <p className="text-xs text-slate-500">{course.teacher?.email}</p>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-600 leading-relaxed">
              {course.teacher?.bio ||
                'Giảng viên phụ trách xây dựng học liệu và đánh giá kết quả học tập của sinh viên.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseDetailPage;
