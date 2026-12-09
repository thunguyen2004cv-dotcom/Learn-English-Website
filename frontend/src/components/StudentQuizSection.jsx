import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HelpCircle,
  Clock,
  CheckCircle2,
  XCircle,
  Play,
  Send,
  Award,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/helpers';

const StudentQuizSection = ({ courseId, onQuizSubmitted }) => {
  const { showToast } = useToast();
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);

  // State làm bài trắc nghiệm trực tiếp
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [resultData, setResultData] = useState(null);
  const startTimeRef = useRef(null);

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get(`/courses/${courseId}/quizzes`);
      setQuizzes(res.data || []);
    } catch {
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const handleSubmitQuiz = useCallback(
    async (autoSubmitted = false) => {
      if (!activeQuiz || submitting) return;
      setSubmitting(true);
      try {
        const elapsed = startTimeRef.current
          ? Math.round((Date.now() - startTimeRef.current) / 1000)
          : 0;
        const res = await axiosClient.post(`/quizzes/${activeQuiz._id}/attempt`, {
          answers: selectedAnswers,
          durationSeconds: elapsed,
        });
        showToast(
          autoSubmitted ? `Hết giờ! Đã tự động thu bài — ${res.message}` : res.message,
          'success'
        );
        setResultData(res.data);
        setActiveQuiz(null);
        loadQuizzes();
        onQuizSubmitted?.();
      } catch (err) {
        showToast(err.message, 'error');
        setActiveQuiz(null);
      } finally {
        setSubmitting(false);
      }
    },
    [activeQuiz, selectedAnswers, submitting, showToast, loadQuizzes, onQuizSubmitted]
  );

  // Đồng hồ đếm ngược thời gian làm bài
  useEffect(() => {
    if (!activeQuiz) return undefined;
    if (secondsLeft <= 0) {
      handleSubmitQuiz(true);
      return undefined;
    }
    const timer = setInterval(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [activeQuiz, secondsLeft, handleSubmitQuiz]);

  const startQuiz = (quiz) => {
    setResultData(null);
    setSelectedAnswers({});
    setActiveQuiz(quiz);
    setSecondsLeft((quiz.durationMinutes || 15) * 60);
    startTimeRef.current = Date.now();
  };

  const formatTimer = (sec) => {
    const m = Math.floor(Math.max(0, sec) / 60);
    const s = Math.max(0, sec) % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />;
  }

  // Màn hình đang làm bài thi Trắc nghiệm
  if (activeQuiz) {
    return (
      <div className="rounded-3xl border-2 border-indigo-600 bg-white p-6 sm:p-8 shadow-lg space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 sticky top-16 bg-white z-10">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              Đang làm bài kiểm tra trắc nghiệm
            </span>
            <h3 className="text-xl font-extrabold text-slate-900">{activeQuiz.title}</h3>
          </div>
          <div
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-base font-extrabold ${
              secondsLeft <= 60
                ? 'bg-rose-100 text-rose-700 animate-pulse'
                : 'bg-indigo-50 text-indigo-700'
            }`}
          >
            <Clock className="h-5 w-5" />
            {formatTimer(secondsLeft)}
          </div>
        </div>

        <div className="space-y-6">
          {activeQuiz.questions.map((q, idx) => (
            <div
              key={q._id}
              className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 space-y-3"
            >
              <p className="text-sm font-extrabold text-slate-900">
                Câu {idx + 1}: {q.questionText}
              </p>
              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  const checked = selectedAnswers[q._id] === optIdx;
                  return (
                    <label
                      key={optIdx}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${
                        checked
                          ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-950'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q_${q._id}`}
                        checked={checked}
                        onChange={() =>
                          setSelectedAnswers((prev) => ({ ...prev, [q._id]: optIdx }))
                        }
                        className="h-4 w-4 text-indigo-600"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Hủy lượt làm bài hiện tại?')) {
                setActiveQuiz(null);
              }
            }}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Thoát
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmitQuiz(false)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Đang chấm điểm...' : 'Nộp bài & Xem điểm ngay'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Kết quả chi tiết vừa nộp */}
      {resultData && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                <Award className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase text-emerald-700">
                  Kết quả chấm tự động tức thì
                </p>
                <p className="text-2xl font-extrabold text-slate-900">
                  {resultData.attempt.score} / 10 điểm ({resultData.attempt.correctCount}/
                  {resultData.attempt.totalQuestions} câu đúng)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setResultData(null)}
              className="rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Đóng xem đáp án
            </button>
          </div>

          <div className="space-y-3 pt-2">
            {resultData.reviewDetails.map((item, idx) => (
              <div
                key={item.questionId}
                className="rounded-2xl bg-white border border-slate-200 p-4 text-xs space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-slate-900">
                    Câu {idx + 1}: {item.questionText}
                  </p>
                  {item.isCorrect ? (
                    <span className="inline-flex shrink-0 items-center gap-1 font-bold text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" /> Đúng
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 font-bold text-rose-600">
                      <XCircle className="h-4 w-4" /> Sai
                    </span>
                  )}
                </div>
                <p className="text-emerald-700 font-semibold">
                  Đáp án đúng: {item.options[item.correctOptionIndex]}
                </p>
                {item.explanation && (
                  <p className="text-slate-600 italic">💡 Giải thích: {item.explanation}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Danh sách đề thi trắc nghiệm */}
      {quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <HelpCircle className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-bold text-slate-800">
            Chưa có bài kiểm tra trắc nghiệm nào
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Các bài Quiz ôn tập tự chấm điểm sẽ xuất hiện tại đây.
          </p>
        </div>
      ) : (
        quizzes.map((q) => {
          const isExpired = q.dueDate && new Date() > new Date(q.dueDate);
          const outOfAttempts = (q.attemptsUsed || 0) >= (q.maxAttempts || 3);

          return (
            <div
              key={q._id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold text-slate-900">{q.title}</h3>
                    {q.bestScore !== null && q.bestScore !== undefined && (
                      <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800">
                        Điểm cao nhất: {q.bestScore}/10
                      </span>
                    )}
                  </div>
                  {q.description && (
                    <p className="mt-1.5 text-sm text-slate-600">{q.description}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium text-slate-500">
                    <span>⏱ Thời gian: {q.durationMinutes} phút</span>
                    <span>📋 Số câu hỏi: {q.questions?.length || 0} câu</span>
                    <span>
                      🔄 Lượt làm bài: {q.attemptsUsed || 0} / {q.maxAttempts}
                    </span>
                    {q.dueDate && <span>📅 Hạn đóng đề: {formatDateTime(q.dueDate)}</span>}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isExpired || outOfAttempts}
                  onClick={() => startQuiz(q)}
                  className="inline-flex w-full sm:w-auto justify-center shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 transition"
                >
                  <Play className="h-4 w-4" />
                  {isExpired
                    ? 'Đã hết hạn'
                    : outOfAttempts
                    ? 'Hết lượt làm bài'
                    : q.attemptsUsed > 0
                    ? 'Làm lại bài Quiz'
                    : 'Bắt đầu làm bài'}
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export default StudentQuizSection;
