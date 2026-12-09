import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, TrendingUp, Search, Award, Download } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import CourseCard from '../../components/CourseCard';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const StudentDashboard = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingCertId, setDownloadingCertId] = useState(null);

  useEffect(() => {
    axiosClient
      .get('/enrollments/my-courses')
      .then((res) => setEnrollments(res.data || []))
      .catch(() => setEnrollments([]))
      .finally(() => setLoading(false));
  }, []);

  const approvedEnrollments = enrollments.filter((e) => e.status !== 'pending');
  const totalEnrolled = approvedEnrollments.length;
  const completedCourses = approvedEnrollments.filter((e) => e.progressPercent === 100).length;
  const avgProgress =
    totalEnrolled === 0
      ? 0
      : Math.round(
          approvedEnrollments.reduce((acc, item) => acc + (item.progressPercent || 0), 0) /
            totalEnrolled
        );

  const handleDownloadCertificate = async (course) => {
    setDownloadingCertId(course._id);
    try {
      const blob = await axiosClient.get(`/enrollments/${course._id}/certificate`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `Chung-chi-${course.code}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('Đã tải Chứng chỉ hoàn thành khóa học (PDF)!', 'success');
    } catch (err) {
      showToast(err.message || 'Không thể tải chứng chỉ.', 'error');
    } finally {
      setDownloadingCertId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Không gian học tập của {user?.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Theo dõi tiến trình hoàn thành bài giảng, làm Quiz, nộp bài tập và nhận Chứng chỉ PDF
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex w-full sm:w-auto justify-center items-center gap-2 self-start rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 transition"
        >
          <Search className="h-4 w-4" />
          Ghi danh thêm lớp mới
        </Link>
      </div>

      {/* Thẻ thống kê tiến độ */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Lớp học chính thức</p>
            <p className="text-2xl font-extrabold text-slate-900">{totalEnrolled}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
            <TrendingUp className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Tiến độ trung bình</p>
            <p className="text-2xl font-extrabold text-slate-900">{avgProgress}%</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Chứng chỉ đã đạt (100%)</p>
            <p className="text-2xl font-extrabold text-slate-900">{completedCourses}</p>
          </div>
        </div>
      </div>

      {/* Danh sách lớp học */}
      <div className="mt-8">
        <h2 className="text-lg font-extrabold text-slate-900 mb-4">Khóa học của tôi</h2>
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : enrollments.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-bold text-slate-800">
              Bạn chưa ghi danh vào lớp học nào
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Khám phá danh mục khóa học đang mở và nhấn Ghi danh để bắt đầu học ngay.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              Khám phá khóa học
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {enrollments.map((item) => (
              <div key={item._id} className="flex flex-col gap-2">
                <CourseCard
                  course={item.course}
                  progressPercent={item.progressPercent}
                  enrollmentStatus={item.status}
                />
                {item.progressPercent === 100 && item.status !== 'pending' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs">
                    <span className="inline-flex min-w-0 items-center gap-1.5 font-bold text-emerald-800">
                      <Award className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span className="truncate">
                        {item.certificateCode || 'Đã đủ điều kiện Chứng chỉ'}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={downloadingCertId === item.course._id}
                      onClick={() => handleDownloadCertificate(item.course)}
                      className="inline-flex shrink-0 whitespace-nowrap items-center gap-1 font-extrabold text-indigo-700 hover:underline"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {downloadingCertId === item.course._id ? 'Đang tải...' : 'Tải PDF'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentDashboard;
