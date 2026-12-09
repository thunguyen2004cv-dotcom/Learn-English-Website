import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  ClipboardList,
  Users,
  Plus,
  Trash2,
  FileText,
  Video,
  BookOpenCheck,
  Download,
  CheckCircle2,
  Award,
  Upload,
  HelpCircle,
  Radio,
  MessageSquare,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ShieldAlert,
  FileSpreadsheet,
  UserCheck,
  UserX,
} from 'lucide-react';
import axiosClient, { getAssetUrl } from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/helpers';
import LiveClassroomPanel from '../../components/LiveClassroomPanel';
import DiscussionBoard from '../../components/DiscussionBoard';

const EMPTY_QUESTION = () => ({
  questionText: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  explanation: '',
  points: 2.5,
});

const TeacherCourseManagePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [course, setCourse] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [students, setStudents] = useState([]);
  const [activeTab, setActiveTab] = useState('materials');
  const [loading, setLoading] = useState(true);

  // --- HỌC LIỆU ---
  const [matForm, setMatForm] = useState({
    chapter: 'Chương 1: Kiến thức nền tảng',
    title: '',
    type: 'pdf',
    description: '',
    videoUrl: '',
    content: '',
  });
  const [matFile, setMatFile] = useState(null);
  const [addingMaterial, setAddingMaterial] = useState(false);

  // --- BÀI TẬP & CHẤM ĐIỂM ---
  const [assignForm, setAssignForm] = useState({
    title: '',
    description: '',
    dueDate: '',
    maxScore: 10,
    allowLateSubmission: true,
    latePenaltyPercent: 10,
  });
  const [assignFile, setAssignFile] = useState(null);
  const [creatingAssign, setCreatingAssign] = useState(false);

  const [selectedAssignmentId, setSelectedAssignmentId] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [similarityReport, setSimilarityReport] = useState(null);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [gradeInputs, setGradeInputs] = useState({});
  const [gradingId, setGradingId] = useState(null);
  const [aiGradingId, setAiGradingId] = useState(null);

  // --- ĐỀ THI TRẮC NGHIỆM (QUIZ) ---
  const [quizForm, setQuizForm] = useState({
    title: '',
    description: '',
    durationMinutes: 15,
    maxAttempts: 3,
    passingScore: 5,
    shuffleQuestions: true,
    questions: [EMPTY_QUESTION()],
  });
  const [aiTopic, setAiTopic] = useState('');
  const [generatingQuizAi, setGeneratingQuizAi] = useState(false);
  const [creatingQuiz, setCreatingQuiz] = useState(false);
  const [selectedQuizId, setSelectedQuizId] = useState(null);
  const [quizAttempts, setQuizAttempts] = useState([]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, aRes, qRes, sRes] = await Promise.all([
        axiosClient.get(`/courses/${id}`),
        axiosClient.get(`/courses/${id}/assignments`),
        axiosClient.get(`/courses/${id}/quizzes`),
        axiosClient.get(`/courses/${id}/students`),
      ]);
      setCourse(cRes.data);
      setAssignments(aRes.data || []);
      setQuizzes(qRes.data || []);
      setStudents(sRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
      navigate('/teacher');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, showToast]);

  const refreshStudents = useCallback(async () => {
    try {
      const sRes = await axiosClient.get(`/courses/${id}/students`);
      setStudents(sRes.data || []);
    } catch {
      // ignore
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (loading) return;
    if (activeTab === 'students') {
      refreshStudents();
    } else if (activeTab === 'assignments') {
      axiosClient
        .get(`/courses/${id}/assignments`)
        .then((res) => setAssignments(res.data || []))
        .catch(() => {});
    } else if (activeTab === 'quizzes') {
      axiosClient
        .get(`/courses/${id}/quizzes`)
        .then((res) => setQuizzes(res.data || []))
        .catch(() => {});
    }
  }, [activeTab, id, loading, refreshStudents]);

  // --- HANDLERS HỌC LIỆU ---
  const handleAddMaterial = async (e) => {
    e.preventDefault();
    setAddingMaterial(true);
    try {
      const formData = new FormData();
      formData.append('chapter', matForm.chapter);
      formData.append('title', matForm.title);
      formData.append('type', matForm.type);
      formData.append('description', matForm.description);
      if (matForm.type === 'pdf' && matFile) {
        formData.append('file', matFile);
      } else if (matForm.type === 'video') {
        formData.append('videoUrl', matForm.videoUrl);
      } else if (matForm.type === 'reading') {
        formData.append('content', matForm.content);
      }

      const res = await axiosClient.post(`/courses/${id}/materials`, formData);
      showToast(res.message, 'success');
      setCourse((prev) => ({ ...prev, materials: res.data }));
      refreshStudents();
      setMatForm((p) => ({
        ...p,
        title: '',
        description: '',
        videoUrl: '',
        content: '',
      }));
      setMatFile(null);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAddingMaterial(false);
    }
  };

  const handleMoveMaterial = async (matId, direction) => {
    try {
      const res = await axiosClient.patch(`/courses/${id}/materials/${matId}/move`, {
        direction,
      });
      setCourse((prev) => ({ ...prev, materials: res.data }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteMaterial = async (matId) => {
    if (!window.confirm('Bạn muốn xóa học liệu này khỏi khóa học?')) return;
    try {
      const res = await axiosClient.delete(`/courses/${id}/materials/${matId}`);
      showToast(res.message, 'success');
      setCourse((prev) => ({ ...prev, materials: res.data }));
      refreshStudents();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // --- HANDLERS BÀI TẬP & AI CHẤM ĐIỂM ---
  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    setCreatingAssign(true);
    try {
      const formData = new FormData();
      formData.append('title', assignForm.title);
      formData.append('description', assignForm.description);
      formData.append('dueDate', assignForm.dueDate);
      formData.append('maxScore', assignForm.maxScore);
      formData.append('allowLateSubmission', assignForm.allowLateSubmission);
      formData.append('latePenaltyPercent', assignForm.latePenaltyPercent);
      if (assignFile) {
        formData.append('attachment', assignFile);
      }

      const res = await axiosClient.post(`/courses/${id}/assignments`, formData);
      showToast(res.message, 'success');
      setAssignForm({
        title: '',
        description: '',
        dueDate: '',
        maxScore: 10,
        allowLateSubmission: true,
        latePenaltyPercent: 10,
      });
      setAssignFile(null);
      const aRes = await axiosClient.get(`/courses/${id}/assignments`);
      setAssignments(aRes.data || []);
      refreshStudents();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCreatingAssign(false);
    }
  };

  const handleDeleteAssignment = async (assignId) => {
    if (!window.confirm('Xóa bài tập này sẽ xóa toàn bộ bài nộp của sinh viên. Tiếp tục?')) return;
    try {
      const res = await axiosClient.delete(`/assignments/${assignId}`);
      showToast(res.message, 'success');
      if (selectedAssignmentId === assignId) {
        setSelectedAssignmentId(null);
        setSubmissions([]);
      }
      const aRes = await axiosClient.get(`/courses/${id}/assignments`);
      setAssignments(aRes.data || []);
      refreshStudents();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openSubmissionsPanel = async (assignId) => {
    setSimilarityReport(null);
    if (selectedAssignmentId === assignId) {
      setSelectedAssignmentId(null);
      return;
    }
    setSelectedAssignmentId(assignId);
    setLoadingSubmissions(true);
    try {
      const res = await axiosClient.get(`/assignments/${assignId}/submissions`);
      const list = res.data?.submissions || [];
      setSubmissions(list);
      const inputs = {};
      list.forEach((s) => {
        inputs[s._id] = {
          score: s.rawScore ?? s.score ?? '',
          feedback: s.feedback || '',
          applyLatePenalty: Boolean(s.isLate),
        };
      });
      setGradeInputs(inputs);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const handleCheckSimilarity = async (assignId) => {
    try {
      const res = await axiosClient.get(`/assignments/${assignId}/similarity`);
      setSimilarityReport(res.data);
      showToast('Đã phân tích mức độ trùng lặp nội dung giữa các bài nộp.', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAiSuggestFeedback = async (submissionId) => {
    setAiGradingId(submissionId);
    try {
      const res = await axiosClient.post(`/ai/submissions/${submissionId}/suggest-feedback`);
      setGradeInputs((prev) => ({
        ...prev,
        [submissionId]: {
          ...prev[submissionId],
          score: res.data?.suggestedScore ?? prev[submissionId]?.score ?? '',
          feedback: res.data?.feedback || '',
        },
      }));
      showToast('Trợ lý AI đã điền gợi ý điểm & lời phê!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAiGradingId(null);
    }
  };

  const handleGradeSubmit = async (e, submissionId) => {
    e.preventDefault();
    const current = gradeInputs[submissionId] || { score: '', feedback: '' };
    setGradingId(submissionId);
    try {
      const res = await axiosClient.patch(`/submissions/${submissionId}/grade`, {
        score: current.score,
        feedback: current.feedback,
        applyLatePenalty: Boolean(current.applyLatePenalty),
      });
      showToast(res.message, 'success');
      setSubmissions((prev) =>
        prev.map((item) => (item._id === submissionId ? { ...item, ...res.data } : item))
      );
      const [aRes, sRes] = await Promise.all([
        axiosClient.get(`/courses/${id}/assignments`),
        axiosClient.get(`/courses/${id}/students`),
      ]);
      setAssignments(aRes.data || []);
      setStudents(sRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setGradingId(null);
    }
  };

  // --- HANDLERS TRẮC NGHIỆM (QUIZ) ---
  const handleGenerateQuizAi = async () => {
    setGeneratingQuizAi(true);
    try {
      const res = await axiosClient.post(`/ai/courses/${id}/generate-quiz`, {
        topic: aiTopic,
        questionCount: 4,
      });
      setQuizForm((prev) => ({
        ...prev,
        title: prev.title || `Trắc nghiệm Ôn tập: ${aiTopic || course.title}`,
        questions: res.data?.questions || [EMPTY_QUESTION()],
      }));
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setGeneratingQuizAi(false);
    }
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    setCreatingQuiz(true);
    try {
      const res = await axiosClient.post(`/courses/${id}/quizzes`, quizForm);
      showToast(res.message, 'success');
      setQuizForm({
        title: '',
        description: '',
        durationMinutes: 15,
        maxAttempts: 3,
        passingScore: 5,
        shuffleQuestions: true,
        questions: [EMPTY_QUESTION()],
      });
      const qRes = await axiosClient.get(`/courses/${id}/quizzes`);
      setQuizzes(qRes.data || []);
      refreshStudents();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCreatingQuiz(false);
    }
  };

  const handleDeleteQuiz = async (quizId) => {
    if (!window.confirm('Xóa bài trắc nghiệm này và toàn bộ lịch sử làm bài?')) return;
    try {
      const res = await axiosClient.delete(`/quizzes/${quizId}`);
      showToast(res.message, 'success');
      const qRes = await axiosClient.get(`/courses/${id}/quizzes`);
      setQuizzes(qRes.data || []);
      refreshStudents();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleQuizAttemptsPanel = async (quizId) => {
    if (selectedQuizId === quizId) {
      setSelectedQuizId(null);
      return;
    }
    setSelectedQuizId(quizId);
    try {
      const res = await axiosClient.get(`/quizzes/${quizId}/attempts`);
      setQuizAttempts(res.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // --- HANDLERS SỔ ĐIỂM & DUYỆT SINH VIÊN ---
  const handleEnrollmentApproval = async (enrollmentId, status) => {
    try {
      const res = await axiosClient.patch(`/enrollments/manage/${enrollmentId}`, { status });
      showToast(res.message, 'success');
      const [sRes, aRes] = await Promise.all([
        axiosClient.get(`/courses/${id}/students`),
        axiosClient.get(`/courses/${id}/assignments`),
      ]);
      setStudents(sRes.data || []);
      setAssignments(aRes.data || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleExportGradebook = async () => {
    try {
      const blob = await axiosClient.get(`/courses/${id}/gradebook/export`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(
        new Blob([blob], { type: 'text/csv;charset=utf-8;' })
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `So-diem-${course.code}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('Đã xuất Sổ điểm lớp học (mở trực tiếp bằng Excel)!', 'success');
    } catch (err) {
      showToast(err.message || 'Không thể xuất bảng điểm.', 'error');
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

  const pendingStudents = students.filter((s) => s.status === 'pending');
  const approvedStudents = students.filter((s) => s.status !== 'pending' && s.status !== 'rejected');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/teacher"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 mb-4"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại Quản lý giảng dạy
      </Link>

      {/* Banner Lớp học */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-indigo-600 px-2.5 py-0.5 text-xs font-bold text-white">
            {course.code}
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {course.category?.name}
          </span>
          {course.inviteCode && (
            <span className="rounded-lg bg-amber-100 px-2.5 py-0.5 text-xs font-mono font-bold text-amber-800">
              Mã tham gia: {course.inviteCode}
            </span>
          )}
        </div>
        <h1 className="mt-2 text-xl sm:text-2xl font-extrabold text-slate-900">{course.title}</h1>
        <p className="mt-1 text-sm text-slate-500">{course.description}</p>

        {/* Thanh 6 Tab Quản lý Lớp học (Vuốt ngang mượt trên điện thoại) */}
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
            Học liệu ({course.materials?.length || 0})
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
            Bài tập & Chấm AI ({assignments.length})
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
            Đề Trắc nghiệm ({quizzes.length})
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
            Phòng học Trực tiếp
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('discussions')}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
              activeTab === 'discussions'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <MessageSquare className="h-4 w-4 shrink-0" />
            Thảo luận Q&A
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('students')}
            className={`inline-flex shrink-0 whitespace-nowrap items-center gap-2 rounded-xl px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-bold transition ${
              activeTab === 'students'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            Sổ điểm & Sinh viên ({approvedStudents.length}
            {pendingStudents.length > 0 ? ` + ${pendingStudents.length} chờ` : ''})
          </button>
        </div>
      </div>

      {/* TAB 1: QUẢN LÝ HỌC LIỆU THEO CHƯƠNG */}
      {activeTab === 'materials' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 min-w-0">
            <form
              onSubmit={handleAddMaterial}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm"
            >
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Plus className="h-5 w-5 text-indigo-600" />
                Đăng tải tài liệu / bài giảng mới
              </h2>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Tên Chương / Học phần *
                </label>
                <input
                  type="text"
                  required
                  value={matForm.chapter}
                  onChange={(e) => setMatForm((p) => ({ ...p, chapter: e.target.value }))}
                  placeholder="VD: Chương 1: Kiến trúc Nền tảng"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Tiêu đề bài học *
                </label>
                <input
                  type="text"
                  required
                  value={matForm.title}
                  onChange={(e) => setMatForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="VD: Bài 4 - Xác thực người dùng với JWT"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Loại học liệu *
                </label>
                <select
                  value={matForm.type}
                  onChange={(e) => setMatForm((p) => ({ ...p, type: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="pdf">Tài liệu PDF / Tệp đính kèm</option>
                  <option value="video">Đường dẫn Video (YouTube / Link)</option>
                  <option value="reading">Bài đọc lý thuyết (Hỗ trợ Markdown & Code)</option>
                </select>
              </div>

              {matForm.type === 'pdf' && (
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Tệp tài liệu tải lên *
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-xs font-semibold text-slate-600 hover:border-indigo-400">
                    <Upload className="h-4 w-4 text-indigo-600" />
                    <span>
                      {matFile ? `Đã chọn: ${matFile.name}` : 'Nhấn để chọn tệp PDF / Slide / DOCX'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.zip"
                      className="hidden"
                      onChange={(e) => setMatFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              )}

              {matForm.type === 'video' && (
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Đường dẫn Video (YouTube URL) *
                  </label>
                  <input
                    type="url"
                    required
                    value={matForm.videoUrl}
                    onChange={(e) => setMatForm((p) => ({ ...p, videoUrl: e.target.value }))}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              {matForm.type === 'reading' && (
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Nội dung bài đọc (Hỗ trợ ## Tiêu đề, **In đậm**, ```code```) *
                  </label>
                  <textarea
                    rows={5}
                    required
                    value={matForm.content}
                    onChange={(e) => setMatForm((p) => ({ ...p, content: e.target.value }))}
                    placeholder="## Khái niệm cốt lõi&#10;Nhập nội dung bài giảng..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Ghi chú ngắn (tùy chọn)
                </label>
                <input
                  type="text"
                  value={matForm.description}
                  onChange={(e) => setMatForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Hướng dẫn sinh viên đọc trước khi làm bài tập..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={addingMaterial}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {addingMaterial ? 'Đang đăng tải...' : 'Thêm vào khóa học'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 min-w-0">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-slate-900">
                Danh sách học liệu đã đăng ({course.materials?.length || 0})
              </h2>
              {!course.materials || course.materials.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">
                  Chưa có tài liệu nào. Hãy sử dụng biểu mẫu bên trái để thêm bài giảng đầu tiên.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {course.materials.map((mat, index) => (
                    <div
                      key={mat._id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200">
                          {mat.type === 'pdf' && <FileText className="h-4 w-4 text-rose-600" />}
                          {mat.type === 'video' && <Video className="h-4 w-4 text-indigo-600" />}
                          {mat.type === 'reading' && (
                            <BookOpenCheck className="h-4 w-4 text-emerald-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="text-[11px] font-bold uppercase text-indigo-600">
                            {mat.chapter || 'Chương 1'}
                          </span>
                          <p className="text-sm font-bold text-slate-900">{mat.title}</p>
                          {mat.description && (
                            <p className="mt-0.5 text-xs text-slate-500">{mat.description}</p>
                          )}
                          {mat.type === 'pdf' && mat.fileUrl && (
                            <a
                              href={getAssetUrl(mat.fileUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" />
                              {mat.fileName || 'Xem tệp PDF'}
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveMaterial(mat._id, 'up')}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-30"
                          title="Chuyển lên trên"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={index === course.materials.length - 1}
                          onClick={() => handleMoveMaterial(mat._id, 'down')}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-30"
                          title="Chuyển xuống dưới"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMaterial(mat._id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Xóa học liệu"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TẠO BÀI TẬP, KIỂM TRA TRÙNG LẶP & AI HỖ TRỢ CHẤM ĐIỂM */}
      {activeTab === 'assignments' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 min-w-0">
            <form
              onSubmit={handleCreateAssignment}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm"
            >
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Plus className="h-5 w-5 text-indigo-600" />
                Giao bài tập mới
              </h2>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Tiêu đề bài tập *
                </label>
                <input
                  type="text"
                  required
                  value={assignForm.title}
                  onChange={(e) => setAssignForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="VD: Bài tập thực hành số 2"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-12 gap-3">
                <div className="xl:col-span-8">
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Hạn nộp *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={assignForm.dueDate}
                    onChange={(e) => setAssignForm((p) => ({ ...p, dueDate: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="xl:col-span-4">
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Thang điểm
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={assignForm.maxScore}
                    onChange={(e) => setAssignForm((p) => ({ ...p, maxScore: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assignForm.allowLateSubmission}
                    onChange={(e) =>
                      setAssignForm((p) => ({ ...p, allowLateSubmission: e.target.checked }))
                    }
                    className="h-4 w-4 rounded text-indigo-600"
                  />
                  Cho phép nộp trễ sau hạn chót
                </label>
                {assignForm.allowLateSubmission && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">Mức trừ điểm nộp muộn (%):</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={assignForm.latePenaltyPercent}
                      onChange={(e) =>
                        setAssignForm((p) => ({ ...p, latePenaltyPercent: e.target.value }))
                      }
                      className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-bold"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Yêu cầu chi tiết *
                </label>
                <textarea
                  rows={4}
                  required
                  value={assignForm.description}
                  onChange={(e) => setAssignForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Mô tả yêu cầu đầu ra, quy cách đặt tên file bài nộp..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Đề bài đính kèm (tùy chọn)
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Upload className="h-4 w-4 text-indigo-600" />
                  <span className="truncate">
                    {assignFile ? assignFile.name : 'Chọn tệp đề bài (PDF/DOCX/ZIP)'}
                  </span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => setAssignFile(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={creatingAssign}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {creatingAssign ? 'Đang tạo bài tập...' : 'Đăng bài tập'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-8 min-w-0 space-y-4">
            {assignments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                Lớp học chưa có bài tập nào.
              </div>
            ) : (
              assignments.map((assign) => {
                const isOpen = selectedAssignmentId === assign._id;
                return (
                  <div
                    key={assign._id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-base font-extrabold text-slate-900">{assign.title}</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Hạn nộp: {formatDateTime(assign.dueDate)} • Thang điểm: {assign.maxScore}{' '}
                          •{' '}
                          {assign.allowLateSubmission === false
                            ? 'Khóa nộp muộn'
                            : `Trừ ${assign.latePenaltyPercent || 0}% nộp muộn`}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openSubmissionsPanel(assign._id)}
                          className={`inline-flex flex-1 sm:flex-initial justify-center whitespace-nowrap items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                            isOpen
                              ? 'bg-indigo-600 text-white'
                              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                          }`}
                        >
                          <Award className="h-4 w-4 shrink-0" />
                          Bài nộp ({assign.submissionCount || 0}/{assign.totalStudents || 0}) • Đã
                          chấm {assign.gradedCount || 0}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAssignment(assign._id)}
                          title="Xóa bài tập"
                          className="shrink-0 rounded-xl border border-slate-200 p-2 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 text-sm text-slate-600 whitespace-pre-line">
                      {assign.description}
                    </p>

                    {isOpen && (
                      <div className="mt-5 border-t border-slate-100 pt-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                            Danh sách bài nộp của sinh viên
                          </h4>
                          {submissions.length >= 2 && (
                            <button
                              type="button"
                              onClick={() => handleCheckSimilarity(assign._id)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Kiểm tra Trùng lặp Nội dung
                            </button>
                          )}
                        </div>

                        {similarityReport && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs space-y-1.5">
                            <p className="font-extrabold text-amber-900">
                              Báo cáo đối sánh tương đồng văn bản ({similarityReport.totalChecked}{' '}
                              bài nộp):
                            </p>
                            {similarityReport.pairs.length === 0 ? (
                              <p className="text-slate-600">
                                Chưa đủ dữ liệu văn bản để đối sánh cặp bài làm.
                              </p>
                            ) : (
                              similarityReport.pairs.slice(0, 4).map((p, idx) => (
                                <div key={idx} className="flex items-center justify-between">
                                  <span>
                                    {p.studentA} ↔ {p.studentB}
                                  </span>
                                  <span
                                    className={`font-extrabold ${
                                      p.similarityPercent >= 65
                                        ? 'text-rose-600'
                                        : p.similarityPercent >= 35
                                        ? 'text-amber-700'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    {p.similarityPercent}% tương đồng
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        )}

                        {loadingSubmissions ? (
                          <p className="text-xs text-slate-500 py-3">Đang tải bài nộp...</p>
                        ) : submissions.length === 0 ? (
                          <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                            Chưa có sinh viên nào nộp bài cho bài tập này.
                          </p>
                        ) : (
                          <div className="space-y-4">
                            {submissions.map((sub) => (
                              <div
                                key={sub._id}
                                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <p className="text-sm font-bold text-slate-900">
                                        {sub.student?.fullName}
                                      </p>
                                      {sub.isLate && (
                                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                                          Nộp trễ
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-slate-500">
                                      {sub.student?.email} • Nộp lúc:{' '}
                                      {formatDateTime(sub.submittedAt)}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={aiGradingId === sub._id}
                                      onClick={() => handleAiSuggestFeedback(sub._id)}
                                      className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-50"
                                    >
                                      <Sparkles className="h-3.5 w-3.5" />
                                      {aiGradingId === sub._id ? 'Đang phân tích...' : 'AI Gợi ý'}
                                    </button>
                                    {sub.score !== null && sub.score !== undefined ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        {sub.score}/{assign.maxScore}
                                      </span>
                                    ) : (
                                      <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800">
                                        Chờ chấm
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {sub.textContent && (
                                  <div className="mt-3 rounded-xl bg-white border border-slate-200 p-3 text-xs text-slate-700 whitespace-pre-line">
                                    {sub.textContent}
                                  </div>
                                )}

                                {sub.fileUrl && (
                                  <a
                                    href={getAssetUrl(sub.fileUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    Tải tệp bài làm: {sub.fileName || 'Bai-lam-sinh-vien'}
                                  </a>
                                )}

                                <form
                                  onSubmit={(e) => handleGradeSubmit(e, sub._id)}
                                  className="mt-4 space-y-2 border-t border-slate-200/70 pt-3"
                                >
                                  {sub.isLate && (
                                    <label className="flex items-center gap-2 text-[11px] font-bold text-rose-700 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(gradeInputs[sub._id]?.applyLatePenalty)}
                                        onChange={(e) =>
                                          setGradeInputs((prev) => ({
                                            ...prev,
                                            [sub._id]: {
                                              ...prev[sub._id],
                                              applyLatePenalty: e.target.checked,
                                            },
                                          }))
                                        }
                                        className="h-3.5 w-3.5 rounded text-rose-600"
                                      />
                                      Tự động trừ {assign.latePenaltyPercent || 0}% điểm do nộp muộn
                                    </label>
                                  )}

                                  <div className="grid gap-2.5 sm:grid-cols-12 items-end">
                                    <div className="sm:col-span-3">
                                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                        Điểm gốc (0 - {assign.maxScore})
                                      </label>
                                      <input
                                        type="number"
                                        step="0.25"
                                        min={0}
                                        max={assign.maxScore}
                                        required
                                        value={gradeInputs[sub._id]?.score ?? ''}
                                        onChange={(e) =>
                                          setGradeInputs((prev) => ({
                                            ...prev,
                                            [sub._id]: {
                                              ...prev[sub._id],
                                              score: e.target.value,
                                            },
                                          }))
                                        }
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold focus:border-indigo-500 focus:outline-none"
                                      />
                                    </div>
                                    <div className="sm:col-span-6">
                                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                        Nhận xét của giảng viên
                                      </label>
                                      <input
                                        type="text"
                                        value={gradeInputs[sub._id]?.feedback ?? ''}
                                        onChange={(e) =>
                                          setGradeInputs((prev) => ({
                                            ...prev,
                                            [sub._id]: {
                                              ...prev[sub._id],
                                              feedback: e.target.value,
                                            },
                                          }))
                                        }
                                        placeholder="Góp ý ưu điểm, điểm cần cải thiện..."
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                                      />
                                    </div>
                                    <div className="sm:col-span-3">
                                      <button
                                        type="submit"
                                        disabled={gradingId === sub._id}
                                        className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60 transition"
                                      >
                                        {gradingId === sub._id ? 'Đang lưu...' : 'Lưu điểm'}
                                      </button>
                                    </div>
                                  </div>
                                </form>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: TẠO ĐỀ TRẮC NGHIỆM & TRỢ LÝ AI SINH CÂU HỎI */}
      {activeTab === 'quizzes' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6 min-w-0">
            <form
              onSubmit={handleCreateQuiz}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-indigo-600" />
                  Biên soạn Đề thi Trắc nghiệm
                </h2>
              </div>

              {/* Hộp Trợ lý AI sinh đề tự động */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2.5">
                <p className="text-xs font-extrabold text-indigo-900 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  Trợ lý AI sinh câu hỏi tự động từ học liệu khóa học
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    placeholder="Chủ đề ưu tiên (để trống để lấy toàn khóa)..."
                    className="flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={generatingQuizAi}
                    onClick={handleGenerateQuizAi}
                    className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {generatingQuizAi ? 'Đang sinh đề...' : '✨ AI Sinh 4 câu'}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Tiêu đề bài trắc nghiệm *
                </label>
                <input
                  type="text"
                  required
                  value={quizForm.title}
                  onChange={(e) => setQuizForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="VD: Kiểm tra 15 phút Chương 1"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    Thời gian (phút)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={quizForm.durationMinutes}
                    onChange={(e) =>
                      setQuizForm((p) => ({ ...p, durationMinutes: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    Số lần làm tối đa
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={quizForm.maxAttempts}
                    onChange={(e) => setQuizForm((p) => ({ ...p, maxAttempts: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
                    Điểm đạt (/10)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={quizForm.passingScore}
                    onChange={(e) => setQuizForm((p) => ({ ...p, passingScore: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Danh sách câu hỏi */}
              <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
                {quizForm.questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-800">
                        Câu hỏi #{qIdx + 1}
                      </span>
                      {quizForm.questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setQuizForm((p) => ({
                              ...p,
                              questions: p.questions.filter((_, i) => i !== qIdx),
                            }))
                          }
                          className="text-xs font-bold text-rose-600 hover:underline"
                        >
                          Xóa câu
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      required
                      value={q.questionText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuizForm((p) => ({
                          ...p,
                          questions: p.questions.map((item, i) =>
                            i === qIdx ? { ...item, questionText: val } : item
                          ),
                        }));
                      }}
                      placeholder="Nhập nội dung câu hỏi..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name={`correct_${qIdx}`}
                            checked={Number(q.correctOptionIndex) === optIdx}
                            onChange={() =>
                              setQuizForm((p) => ({
                                ...p,
                                questions: p.questions.map((item, i) =>
                                  i === qIdx ? { ...item, correctOptionIndex: optIdx } : item
                                ),
                              }))
                            }
                            title="Chọn làm đáp án đúng"
                          />
                          <input
                            type="text"
                            required={optIdx < 2}
                            value={opt}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQuizForm((p) => ({
                                ...p,
                                questions: p.questions.map((item, i) =>
                                  i === qIdx
                                    ? {
                                        ...item,
                                        options: item.options.map((o, oi) =>
                                          oi === optIdx ? val : o
                                        ),
                                      }
                                    : item
                                ),
                              }));
                            }}
                            placeholder={`Phương án ${String.fromCharCode(65 + optIdx)}`}
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={q.explanation || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuizForm((p) => ({
                          ...p,
                          questions: p.questions.map((item, i) =>
                            i === qIdx ? { ...item, explanation: val } : item
                          ),
                        }));
                      }}
                      placeholder="Giải thích đáp án đúng (hiển thị sau khi sinh viên nộp bài)..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]"
                    />
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setQuizForm((p) => ({
                      ...p,
                      questions: [...p.questions, EMPTY_QUESTION()],
                    }))
                  }
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  + Thêm câu hỏi
                </button>
                <button
                  type="submit"
                  disabled={creatingQuiz}
                  className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {creatingQuiz ? 'Đang lưu đề...' : 'Phát hành Đề Trắc nghiệm'}
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-6 min-w-0 space-y-4">
            {quizzes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                Chưa có đề trắc nghiệm nào trong lớp học này.
              </div>
            ) : (
              quizzes.map((q) => (
                <div
                  key={q._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{q.title}</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {q.questions?.length || 0} câu • {q.durationMinutes} phút • Đã làm:{' '}
                        {q.totalAttempts || 0} lượt
                        {q.avgScore !== null ? ` • Điểm TB: ${q.avgScore}/10` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleQuizAttemptsPanel(q._id)}
                        className="rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                      >
                        Kết quả ({q.totalAttempts || 0})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuiz(q._id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {selectedQuizId === q._id && (
                    <div className="border-t border-slate-100 pt-3 space-y-2">
                      {quizAttempts.length === 0 ? (
                        <p className="text-xs text-slate-500">Chưa có sinh viên nào làm bài.</p>
                      ) : (
                        quizAttempts.map((att) => (
                          <div
                            key={att._id}
                            className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                          >
                            <div>
                              <span className="font-bold text-slate-900">
                                {att.student?.fullName}
                              </span>
                              <span className="ml-2 text-slate-500">
                                ({formatDateTime(att.submittedAt)})
                              </span>
                            </div>
                            <span
                              className={`font-extrabold ${
                                att.passed ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              {att.score}/10 ({att.correctCount}/{att.totalQuestions} câu)
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: PHÒNG HỌC TRỰC TIẾP WEBRTC & ĐIỂM DANH TỰ ĐỘNG */}
      {activeTab === 'live' && (
        <div className="mt-6">
          <LiveClassroomPanel courseId={id} isTeacher onChanged={refreshStudents} />
        </div>
      )}

      {/* TAB 5: DIỄN ĐÀN THẢO LUẬN & HỎI ĐÁP */}
      {activeTab === 'discussions' && (
        <div className="mt-6">
          <DiscussionBoard courseId={id} materials={course.materials || []} />
        </div>
      )}

      {/* TAB 6: SỔ ĐIỂM TỔNG HỢP, DUYỆT GHI DANH & XUẤT BẢNG ĐIỂM EXCEL */}
      {activeTab === 'students' && (
        <div className="mt-6 space-y-6">
          {/* Danh sách sinh viên chờ duyệt vào lớp */}
          {pendingStudents.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-amber-900">
                Yêu cầu xin tham gia lớp đang chờ xét duyệt ({pendingStudents.length})
              </h3>
              <div className="space-y-2">
                {pendingStudents.map((row) => (
                  <div
                    key={row._id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-amber-200 p-3.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{row.student?.fullName}</p>
                      <p className="text-xs text-slate-500">{row.student?.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEnrollmentApproval(row._id, 'approved')}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Chấp thuận
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEnrollmentApproval(row._id, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Từ chối
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bảng Sổ điểm Tổng hợp */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Sổ điểm Tổng hợp Lớp học ({approvedStudents.length} sinh viên chính thức)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Trọng số tự động: Chuyên cần học liệu (20%) • Trắc nghiệm Quiz (30%) • Bài tập tự luận (50%)
                </p>
              </div>

              {approvedStudents.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportGradebook}
                  className="inline-flex items-center gap-2 self-start rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Xuất Sổ điểm Excel (.csv)
                </button>
              )}
            </div>

            {approvedStudents.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Chưa có sinh viên chính thức trong lớp học này.
              </div>
            ) : (
              <>
                {/* Giao diện thẻ Sổ điểm tối ưu cho Điện thoại (Mobile < md) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {approvedStudents.map((row) => (
                    <div key={row._id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-slate-900">
                            {row.student?.fullName}
                          </p>
                          <p className="truncate text-xs text-slate-500">{row.student?.email}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="text-base font-extrabold text-indigo-700">
                            {row.finalGrade}
                          </span>
                          <span className="ml-1.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                            {row.classification}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-600">Chuyên cần học liệu</span>
                          <span className="font-bold text-indigo-700">{row.progressPercent}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${row.progressPercent}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Bài tập TB
                          </p>
                          <p className="mt-0.5 font-bold text-slate-800">
                            {row.averageScore !== null ? `${row.averageScore}/10` : '—'}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            ({row.submittedAssignments}/{row.totalAssignments})
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Quiz TB
                          </p>
                          <p className="mt-0.5 font-bold text-slate-800">
                            {row.quizAverage !== null ? `${row.quizAverage}/10` : '—'}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            ({row.completedQuizzes}/{row.totalQuizzes})
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Điểm danh
                          </p>
                          <p className="mt-0.5 font-bold text-slate-800">
                            {row.liveAttended}/{row.totalLiveSessions}
                          </p>
                          <p className="text-[10px] text-slate-400">buổi Live</p>
                        </div>
                      </div>

                      {row.certificateCode && (
                        <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-1.5 text-xs">
                          <span className="font-semibold text-emerald-800">Mã chứng chỉ:</span>
                          <span className="font-mono font-bold text-emerald-700">
                            {row.certificateCode}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Bảng Sổ điểm đầy đủ cho Laptop / Tablet (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 whitespace-nowrap">
                      <tr>
                        <th className="px-5 py-3.5">Sinh viên</th>
                        <th className="px-5 py-3.5">Chuyên cần</th>
                        <th className="px-5 py-3.5">Điểm danh Live</th>
                        <th className="px-5 py-3.5">Bài tập TB</th>
                        <th className="px-5 py-3.5">Quiz TB</th>
                        <th className="px-5 py-3.5">Tổng kết (Hệ 10)</th>
                        <th className="px-5 py-3.5">Chứng chỉ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {approvedStudents.map((row) => (
                        <tr key={row._id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-4">
                            <p className="font-bold text-slate-900">{row.student?.fullName}</p>
                            <p className="text-xs text-slate-500">{row.student?.email}</p>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-20 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-indigo-600"
                                  style={{ width: `${row.progressPercent}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-indigo-700">
                                {row.progressPercent}%
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-xs font-semibold text-slate-600 whitespace-nowrap">
                            {row.liveAttended} / {row.totalLiveSessions} buổi
                          </td>
                          <td className="px-5 py-4 text-xs whitespace-nowrap">
                            <span className="font-bold text-slate-800">
                              {row.averageScore !== null ? `${row.averageScore}/10` : '—'}
                            </span>
                            <span className="block text-[11px] text-slate-400">
                              ({row.submittedAssignments}/{row.totalAssignments} bài)
                            </span>
                          </td>
                          <td className="px-5 py-4 text-xs whitespace-nowrap">
                            <span className="font-bold text-slate-800">
                              {row.quizAverage !== null ? `${row.quizAverage}/10` : '—'}
                            </span>
                            <span className="block text-[11px] text-slate-400">
                              ({row.completedQuizzes}/{row.totalQuizzes} đề)
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span className="text-sm font-extrabold text-indigo-700">
                              {row.finalGrade}
                            </span>
                            <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                              {row.classification}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-xs font-mono font-bold text-emerald-700 whitespace-nowrap">
                            {row.certificateCode || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherCourseManagePage;
