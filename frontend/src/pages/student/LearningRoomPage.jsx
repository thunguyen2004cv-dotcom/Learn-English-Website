import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  FileText,
  Video,
  BookOpenCheck,
  Download,
  CheckCircle2,
  Circle,
  Upload,
  Award,
  Clock,
  ExternalLink,
  Send,
  HelpCircle,
  Radio,
  MessageSquare,
  StickyNote,
  Trash2,
  Lock,
  History,
} from 'lucide-react';
import axiosClient, { getAssetUrl } from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { formatDateTime, getYoutubeEmbedUrl } from '../../utils/helpers';
import MarkdownRenderer from '../../components/MarkdownRenderer';
import StudentQuizSection from '../../components/StudentQuizSection';
import LiveClassroomPanel from '../../components/LiveClassroomPanel';
import DiscussionBoard from '../../components/DiscussionBoard';
import AiTutorPanel from '../../components/AiTutorPanel';

const LearningRoomPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [course, setCourse] = useState(null);
  const [enrollment, setEnrollment] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [activeTab, setActiveTab] = useState('materials'); // 'materials' | 'assignments' | 'quizzes' | 'live' | 'community'
  const [selectedMaterialId, setSelectedMaterialId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [togglingProgress, setTogglingProgress] = useState(false);
  const [downloadingCert, setDownloadingCert] = useState(false);

  // Ghi chú cá nhân
  const [noteContent, setNoteContent] = useState('');
  const [noteTimestamp, setNoteTimestamp] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // State form nộp bài tập theo từng assignmentId
  const [draftTexts, setDraftTexts] = useState({});
  const [draftFiles, setDraftFiles] = useState({});
  const [submittingId, setSubmittingId] = useState(null);

  const loadRoomData = useCallback(async () => {
    setLoading(true);
    try {
      const courseRes = await axiosClient.get(`/courses/${id}`);
      const cData = courseRes.data;

      if (!cData.isEnrolled) {
        showToast(
          cData.enrollmentStatus === 'pending'
            ? 'Yêu cầu ghi danh của bạn đang chờ giảng viên phê duyệt.'
            : 'Vui lòng ghi danh vào khóa học trước khi vào phòng học.',
          'info'
        );
        navigate(`/courses/${id}`, { replace: true });
        return;
      }

      setCourse(cData);
      setEnrollment(cData.enrollment);
      if (cData.materials?.length > 0) {
        setSelectedMaterialId((prev) => prev || cData.materials[0]._id);
      }

      const assignRes = await axiosClient.get(`/courses/${id}/assignments`);
      const list = assignRes.data || [];
      setAssignments(list);

      const initialTexts = {};
      list.forEach((a) => {
        if (a.mySubmission?.textContent) {
          initialTexts[a._id] = a.mySubmission.textContent;
        }
      });
      setDraftTexts(initialTexts);
    } catch (err) {
      showToast(err.message, 'error');
      navigate('/student');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showToast]);

  const refreshRoomQuietly = useCallback(async () => {
    try {
      const [courseRes, assignRes] = await Promise.all([
        axiosClient.get(`/courses/${id}`),
        axiosClient.get(`/courses/${id}/assignments`),
      ]);
      if (courseRes.data?.isEnrolled) {
        setCourse(courseRes.data);
        setEnrollment(courseRes.data.enrollment);
      }
      setAssignments(assignRes.data || []);
    } catch {
      // ignore
    }
  }, [id]);

  useEffect(() => {
    loadRoomData();
  }, [loadRoomData]);

  useEffect(() => {
    if (!loading) {
      refreshRoomQuietly();
    }
  }, [activeTab, loading, refreshRoomQuietly]);

  const isMaterialCompleted = useCallback(
    (matId) =>
      (enrollment?.completedMaterials || []).some((m) => String(m) === String(matId)),
    [enrollment]
  );

  // Nhóm bài học theo Chương
  const groupedMaterials = useMemo(() => {
    const map = new Map();
    const list = course?.materials || [];
    list.forEach((mat, index) => {
      const ch = mat.chapter || 'Chương 1: Kiến thức nền tảng';
      if (!map.has(ch)) map.set(ch, []);
      map.get(ch).push({ ...mat, flatIndex: index });
    });
    return Array.from(map.entries());
  }, [course]);

  const isMaterialLocked = useCallback(
    (flatIndex) => {
      if (!course?.sequentialLearning || flatIndex <= 0) return false;
      const prevMat = course.materials[flatIndex - 1];
      return prevMat ? !isMaterialCompleted(prevMat._id) : false;
    },
    [course, isMaterialCompleted]
  );

  const handleToggleMaterial = async (matId) => {
    setTogglingProgress(true);
    try {
      const res = await axiosClient.patch(`/enrollments/${id}/progress`, {
        materialId: matId,
      });
      setEnrollment(res.data);
      if (res.data?.progressPercent === 100 && enrollment?.progressPercent < 100) {
        showToast(res.message, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setTogglingProgress(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!selectedMaterialId || !noteContent.trim()) return;
    setSavingNote(true);
    try {
      const res = await axiosClient.post(`/enrollments/${id}/notes`, {
        materialId: selectedMaterialId,
        content: noteContent,
        videoTimestamp: noteTimestamp,
      });
      setEnrollment((prev) => ({ ...prev, notes: res.data }));
      setNoteContent('');
      setNoteTimestamp('');
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId) => {
    try {
      const res = await axiosClient.delete(`/enrollments/${id}/notes/${noteId}`);
      setEnrollment((prev) => ({ ...prev, notes: res.data }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDownloadCertificate = async () => {
    setDownloadingCert(true);
    try {
      const blob = await axiosClient.get(`/enrollments/${id}/certificate`, {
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
      loadRoomData();
    } catch (err) {
      showToast(err.message || 'Chưa thể tải chứng chỉ.', 'error');
    } finally {
      setDownloadingCert(false);
    }
  };

  const handleSubmitAssignment = async (e, assignmentId) => {
    e.preventDefault();
    const textContent = draftTexts[assignmentId] || '';
    const file = draftFiles[assignmentId] || null;

    setSubmittingId(assignmentId);
    try {
      const formData = new FormData();
      formData.append('textContent', textContent);
      if (file) {
        formData.append('file', file);
      }

      const res = await axiosClient.post(`/assignments/${assignmentId}/submit`, formData);
      showToast(res.message, 'success');

      const assignRes = await axiosClient.get(`/courses/${id}/assignments`);
      setAssignments(assignRes.data || []);
      setDraftFiles((prev) => ({ ...prev, [assignmentId]: null }));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmittingId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <div className="h-72 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (!course) return null;

  const selectedMaterial =
    course.materials?.find((m) => String(m._id) === String(selectedMaterialId)) ||
    course.materials?.[0] ||
    null;

  const embedVideoUrl = selectedMaterial
    ? getYoutubeEmbedUrl(selectedMaterial.videoUrl)
    : null;

  const currentMaterialNotes = (enrollment?.notes || []).filter(
    (n) => String(n.materialId) === String(selectedMaterial?._id)
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/student"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại Khóa học của tôi
      </Link>

      {/* Thanh tiêu đề lớp học & Tiến độ */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
                {course.code}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                Giảng viên: {course.teacher?.fullName}
              </span>
              {course.sequentialLearning && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                  <Lock className="h-3 w-3" />
                  Lộ trình tuần tự
                </span>
              )}
            </div>
            <h1 className="mt-2 text-xl sm:text-2xl font-extrabold text-slate-900">
              {course.title}
            </h1>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {enrollment?.progressPercent === 100 && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 flex flex-col justify-between">
                <span className="text-[11px] font-extrabold uppercase text-emerald-700">
                  🎓 Đã hoàn thành 100%
                </span>
                <button
                  type="button"
                  disabled={downloadingCert}
                  onClick={handleDownloadCertificate}
                  className="mt-1.5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition"
                >
                  <Award className="h-4 w-4" />
                  {downloadingCert ? 'Đang tạo PDF...' : 'Tải Chứng chỉ PDF'}
                </button>
              </div>
            )}

            <div className="w-full sm:w-72 rounded-2xl bg-slate-50 border border-slate-200 p-4">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-600">Tiến trình học tập</span>
                <span className="font-extrabold text-indigo-600">
                  {enrollment?.progressPercent || 0}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${enrollment?.progressPercent || 0}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Đã hoàn thành {enrollment?.completedMaterials?.length || 0} /{' '}
                {course.materials?.length || 0} bài học
              </p>
            </div>
          </div>
        </div>

        {/* Chuyển 5 Tab Phòng học (Vuốt ngang trên điện thoại, tự xuống dòng trên máy tính) */}
        <div className="mt-5 flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 border-t border-slate-100 pt-4 -mx-1 px-1 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => setActiveTab('materials')}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
              activeTab === 'materials'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            Bài giảng & Ghi chú ({course.materials?.length || 0})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assignments')}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
              activeTab === 'assignments'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ClipboardList className="h-4 w-4 shrink-0" />
            Bài tập ({assignments.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('quizzes')}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
              activeTab === 'quizzes'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            Thi Trắc nghiệm ({course.quizCount || 0})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
              activeTab === 'live'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Radio className="h-4 w-4 shrink-0" />
            Phòng học Trực tiếp ({course.liveSessionCount || 0})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('community')}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
              activeTab === 'community'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <MessageSquare className="h-4 w-4 shrink-0" />
            Thảo luận & Trợ giảng AI
          </button>
        </div>
      </div>

      {/* TAB 1: HỌC LIỆU THEO CHƯƠNG & GHI CHÚ CÁ NHÂN */}
      {activeTab === 'materials' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Danh sách bài học bên trái phân theo Chương */}
          <div className="lg:col-span-4 min-w-0">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 max-h-80 lg:max-h-none overflow-y-auto">
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-700 px-2">
                Đề cương bài học
              </h2>
              {groupedMaterials.length === 0 ? (
                <p className="px-2 py-4 text-sm text-slate-500">Chưa có học liệu nào.</p>
              ) : (
                groupedMaterials.map(([chapterTitle, items]) => (
                  <div key={chapterTitle} className="space-y-1.5">
                    <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-indigo-700">
                      {chapterTitle}
                    </p>
                    {items.map((mat) => {
                      const active = String(selectedMaterial?._id) === String(mat._id);
                      const done = isMaterialCompleted(mat._id);
                      const locked = isMaterialLocked(mat.flatIndex);

                      return (
                        <button
                          key={mat._id}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              showToast(
                                'Vui lòng hoàn thành bài học phía trước để mở khóa bài này.',
                                'info'
                              );
                              return;
                            }
                            setSelectedMaterialId(mat._id);
                          }}
                          className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-50/70'
                              : locked
                              ? 'border-slate-100 bg-slate-50 opacity-65'
                              : 'border-slate-200/80 hover:bg-slate-50'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : locked ? (
                              <Lock className="h-4 w-4 text-slate-400" />
                            ) : (
                              <Circle className="h-4 w-4 text-slate-300" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs font-bold leading-snug ${
                                active ? 'text-indigo-900' : 'text-slate-800'
                              }`}
                            >
                              {mat.title}
                            </p>
                            <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                              {mat.type === 'pdf' && <FileText className="h-3 w-3 text-rose-500" />}
                              {mat.type === 'video' && (
                                <Video className="h-3 w-3 text-indigo-500" />
                              )}
                              {mat.type === 'reading' && (
                                <BookOpenCheck className="h-3 w-3 text-emerald-500" />
                              )}
                              {mat.type === 'pdf'
                                ? 'Tài liệu PDF'
                                : mat.type === 'video'
                                ? 'Video bài giảng'
                                : 'Bài đọc Markdown'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Khung xem nội dung bài học + Ghi chú cá nhân bên phải */}
          <div className="lg:col-span-8 min-w-0 space-y-6">
            {selectedMaterial ? (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b border-slate-100">
                    <div>
                      <span className="inline-block rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                        {selectedMaterial.chapter || 'Chương 1'}
                      </span>
                      <h2 className="mt-2 text-xl font-extrabold text-slate-900">
                        {selectedMaterial.title}
                      </h2>
                      {selectedMaterial.description && (
                        <p className="mt-1 text-sm text-slate-500">
                          {selectedMaterial.description}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={togglingProgress}
                      onClick={() => handleToggleMaterial(selectedMaterial._id)}
                      className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                        isMaterialCompleted(selectedMaterial._id)
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {isMaterialCompleted(selectedMaterial._id)
                        ? 'Đã hoàn thành bài này'
                        : 'Đánh dấu đã học xong'}
                    </button>
                  </div>

                  {/* Hiển thị tùy theo loại tài liệu */}
                  <div className="mt-6">
                    {selectedMaterial.type === 'pdf' && (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center">
                        <FileText className="mx-auto h-12 w-12 text-rose-600" />
                        <p className="mt-3 text-sm font-bold text-slate-900">
                          {selectedMaterial.fileName || 'Tai-lieu-hoc-tap.pdf'}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Nhấn nút bên dưới để mở xem trực tiếp hoặc tải tài liệu về máy tính của bạn.
                        </p>
                        <div className="mt-5 flex flex-wrap justify-center gap-3">
                          <a
                            href={getAssetUrl(selectedMaterial.fileUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 transition"
                          >
                            <Download className="h-4 w-4" />
                            Xem / Tải tài liệu xuống
                          </a>
                        </div>
                      </div>
                    )}

                    {selectedMaterial.type === 'video' && (
                      <div className="space-y-4">
                        {embedVideoUrl ? (
                          <div className="aspect-video w-full overflow-hidden rounded-2xl bg-slate-900 shadow">
                            <iframe
                              src={embedVideoUrl}
                              title={selectedMaterial.title}
                              className="h-full w-full"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                            />
                          </div>
                        ) : null}
                        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                          <span className="truncate text-slate-600">
                            Nguồn video: {selectedMaterial.videoUrl}
                          </span>
                          <a
                            href={selectedMaterial.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-bold text-indigo-600 hover:underline ml-3"
                          >
                            Mở tab mới <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    )}

                    {selectedMaterial.type === 'reading' && (
                      <div className="min-w-0 max-w-full overflow-hidden rounded-2xl border border-slate-100 bg-slate-50/60 p-4 sm:p-6">
                        <MarkdownRenderer content={selectedMaterial.content} />
                      </div>
                    )}
                  </div>
                </div>

                {/* Sổ tay Ghi chú Cá nhân theo bài học & Mốc thời gian Video */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <StickyNote className="h-4 w-4 text-amber-500" />
                      Ghi chú cá nhân cho bài học này ({currentMaterialNotes.length})
                    </h3>
                  </div>

                  <form
                    onSubmit={handleAddNote}
                    className="flex flex-col sm:flex-row gap-2.5"
                  >
                    {selectedMaterial.type === 'video' && (
                      <input
                        type="text"
                        value={noteTimestamp}
                        onChange={(e) => setNoteTimestamp(e.target.value)}
                        placeholder="Mốc giờ (VD: 08:30)"
                        className="w-full sm:w-36 rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono focus:border-indigo-500 focus:outline-none"
                      />
                    )}
                    <input
                      type="text"
                      required
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Ghi lại công thức, từ khóa hoặc ý quan trọng cần nhớ..."
                      className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={savingNote}
                      className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-600 disabled:opacity-60 transition"
                    >
                      Lưu ghi chú
                    </button>
                  </form>

                  {currentMaterialNotes.length > 0 && (
                    <div className="space-y-2">
                      {currentMaterialNotes.map((note) => (
                        <div
                          key={note._id}
                          className="flex items-start justify-between gap-3 rounded-xl border border-amber-200/70 bg-amber-50/50 p-3 text-xs"
                        >
                          <div>
                            {note.videoTimestamp && (
                              <span className="mr-2 rounded bg-amber-200/80 px-1.5 py-0.5 font-mono font-bold text-amber-900">
                                ⏱ {note.videoTimestamp}
                              </span>
                            )}
                            <span className="text-slate-800">{note.content}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note._id)}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                Giảng viên chưa đăng tải học liệu nào cho khóa học này.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: BÀI TẬP & NỘP BÀI + CHÍNH SÁCH TRỄ HẠN & LỊCH SỬ NỘP */}
      {activeTab === 'assignments' && (
        <div className="mt-6 space-y-6">
          {assignments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <ClipboardList className="mx-auto h-10 w-10 text-slate-400" />
              <h3 className="mt-3 text-base font-bold text-slate-800">
                Chưa có bài tập nào được giao
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Khi giảng viên tạo bài tập mới, bạn sẽ thấy đề bài và khung nộp bài tại đây.
              </p>
            </div>
          ) : (
            assignments.map((assign) => {
              const sub = assign.mySubmission;
              const isGraded = sub && sub.score !== null && sub.score !== undefined;
              const isSubmitted = Boolean(sub);
              const isPastDue = assign.dueDate && new Date() > new Date(assign.dueDate);
              const lockedLate = isPastDue && assign.allowLateSubmission === false;

              return (
                <div
                  key={assign._id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-extrabold text-slate-900">{assign.title}</h3>
                        {isGraded ? (
                          <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800">
                            Đã chấm điểm: {sub.score} / {assign.maxScore}
                          </span>
                        ) : isSubmitted ? (
                          <span className="rounded-full bg-sky-100 px-3 py-0.5 text-xs font-bold text-sky-800">
                            Đã nộp — Chờ giảng viên chấm
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800">
                            Chưa nộp bài
                          </span>
                        )}
                        {sub?.isLate && (
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                            Nộp muộn
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Clock className="h-3.5 w-3.5 text-amber-600" />
                          Hạn nộp: {formatDateTime(assign.dueDate)}
                        </span>
                        <span className="font-medium">
                          Thang điểm: {assign.maxScore} điểm
                        </span>
                        <span className="font-medium text-slate-600">
                          {assign.allowLateSubmission === false
                            ? '🔒 Không nhận nộp muộn'
                            : `⚠️ Nộp trễ trừ ${assign.latePenaltyPercent || 0}%`}
                        </span>
                      </div>
                    </div>

                    {assign.attachmentUrl && (
                      <a
                        href={getAssetUrl(assign.attachmentUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 self-start rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Đề bài: {assign.attachmentName || 'Tải tệp đính kèm'}
                      </a>
                    )}
                  </div>

                  <p className="mt-4 whitespace-pre-line text-sm text-slate-700 leading-relaxed">
                    {assign.description}
                  </p>

                  {/* Kết quả chấm điểm */}
                  {isGraded && (
                    <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                          <Award className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                            Kết quả đánh giá từ Giảng viên
                          </p>
                          <p className="text-xl font-extrabold text-emerald-950">
                            Điểm chính thức: {sub.score} / {assign.maxScore}
                            {sub.latePenaltyApplied > 0
                              ? ` (Điểm gốc ${sub.rawScore}, trừ ${sub.latePenaltyApplied}% nộp muộn)`
                              : ''}
                          </p>
                        </div>
                      </div>
                      {sub.feedback && (
                        <p className="mt-3 rounded-xl bg-white/90 p-3.5 text-sm text-slate-700 border border-emerald-100">
                          <span className="font-bold text-slate-900">Nhận xét: </span>
                          {sub.feedback}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Thông tin bài đã nộp & Lịch sử các lần nộp */}
                  {isSubmitted && (
                    <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-2">
                      <p className="font-bold text-slate-800">
                        Bài nộp hiện tại ({formatDateTime(sub.submittedAt)}):
                      </p>
                      {sub.textContent && (
                        <p className="whitespace-pre-line text-slate-700">{sub.textContent}</p>
                      )}
                      {sub.fileUrl && (
                        <a
                          href={getAssetUrl(sub.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-bold text-indigo-600 hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Tệp đã nộp: {sub.fileName || 'Xem tệp bài làm'}
                        </a>
                      )}

                      {sub.submissionHistory?.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/80">
                          <p className="inline-flex items-center gap-1 font-bold text-slate-700">
                            <History className="h-3.5 w-3.5 text-indigo-600" />
                            Lịch sử các lần nộp trước ({sub.submissionHistory.length} bản):
                          </p>
                          <ul className="mt-1 space-y-1 pl-4 list-disc text-[11px] text-slate-500">
                            {sub.submissionHistory.map((h, i) => (
                              <li key={h._id || i}>
                                {formatDateTime(h.submittedAt)} —{' '}
                                {h.textContent
                                  ? h.textContent.slice(0, 90)
                                  : h.fileName || 'Tệp đính kèm'}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Form nộp hoặc cập nhật bài làm */}
                  {!isGraded && (
                    lockedLate ? (
                      <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
                        🔒 Bài tập này đã quá hạn nộp và giảng viên đã khóa nhận bài nộp trễ.
                      </div>
                    ) : (
                      <form
                        onSubmit={(e) => handleSubmitAssignment(e, assign._id)}
                        className="mt-5 space-y-3 border-t border-slate-100 pt-5"
                      >
                        <label className="block text-xs font-bold uppercase tracking-wide text-slate-700">
                          {isSubmitted ? 'Cập nhật lại bài nộp của bạn' : 'Nộp bài làm của bạn'}
                        </label>
                        <textarea
                          rows={3}
                          value={draftTexts[assign._id] || ''}
                          onChange={(e) =>
                            setDraftTexts((prev) => ({ ...prev, [assign._id]: e.target.value }))
                          }
                          placeholder="Nhập nội dung câu trả lời, thuyết minh hoặc đường dẫn GitHub..."
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />

                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                            <Upload className="h-4 w-4 text-indigo-600" />
                            <span>
                              {draftFiles[assign._id]
                                ? `Đã chọn: ${draftFiles[assign._id].name}`
                                : 'Đính kèm tệp bài làm (PDF, DOCX, ZIP...)'}
                            </span>
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                setDraftFiles((prev) => ({ ...prev, [assign._id]: file }));
                              }}
                            />
                          </label>

                          <button
                            type="submit"
                            disabled={submittingId === assign._id}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 transition"
                          >
                            <Send className="h-4 w-4" />
                            {submittingId === assign._id
                              ? 'Đang tải bài nộp...'
                              : isSubmitted
                              ? 'Cập nhật bài nộp'
                              : 'Nộp bài tập'}
                          </button>
                        </div>
                      </form>
                    )
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: THI TRẮC NGHIỆM TỰ CHẤM */}
      {activeTab === 'quizzes' && (
        <div className="mt-6">
          <StudentQuizSection courseId={id} onQuizSubmitted={refreshRoomQuietly} />
        </div>
      )}

      {/* TAB 4: PHÒNG HỌC TRỰC TIẾP WEBRTC & ĐIỂM DANH TỰ ĐỘNG */}
      {activeTab === 'live' && (
        <div className="mt-6">
          <LiveClassroomPanel
            courseId={id}
            isTeacher={false}
            onChanged={refreshRoomQuietly}
          />
        </div>
      )}

      {/* TAB 5: THẢO LUẬN Q&A THỜI GIAN THỰC & TRỢ GIẢNG AI */}
      {activeTab === 'community' && (
        <div className="mt-6 space-y-6">
          <AiTutorPanel courseId={id} selectedMaterial={selectedMaterial} />
          <DiscussionBoard
            courseId={id}
            materials={course.materials || []}
            selectedMaterialId={selectedMaterial?._id}
          />
        </div>
      )}
    </div>
  );
};

export default LearningRoomPage;
