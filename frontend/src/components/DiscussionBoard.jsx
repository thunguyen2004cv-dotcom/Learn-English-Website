import { useCallback, useEffect, useState } from 'react';
import {
  MessageSquare,
  Send,
  CheckCircle2,
  Trash2,
  CornerDownRight,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { getSocket } from '../api/socketClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime, getRoleBadgeClass, getRoleLabel } from '../utils/helpers';

const DiscussionBoard = ({ courseId, materials = [], selectedMaterialId = '' }) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [threads, setThreads] = useState([]);
  const [filterMaterialId, setFilterMaterialId] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachMaterialId, setAttachMaterialId] = useState(selectedMaterialId || '');
  const [posting, setPosting] = useState(false);
  const [replyTexts, setReplyTexts] = useState({});

  const loadDiscussions = useCallback(async () => {
    try {
      const params = {};
      if (filterMaterialId) params.materialId = filterMaterialId;
      const res = await axiosClient.get(`/courses/${courseId}/discussions`, { params });
      setThreads(res.data || []);
    } catch {
      // ignore
    }
  }, [courseId, filterMaterialId]);

  useEffect(() => {
    loadDiscussions();
  }, [loadDiscussions]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('course:join', courseId);

    const onCreated = (doc) => {
      setThreads((prev) => {
        if (prev.some((t) => t._id === doc._id)) return prev;
        return [doc, ...prev];
      });
    };

    const onUpdated = (doc) => {
      setThreads((prev) => prev.map((t) => (t._id === doc._id ? doc : t)));
    };

    const onDeleted = ({ _id }) => {
      setThreads((prev) => prev.filter((t) => t._id !== _id));
    };

    socket.on('discussion:created', onCreated);
    socket.on('discussion:updated', onUpdated);
    socket.on('discussion:deleted', onDeleted);

    return () => {
      socket.emit('course:leave', courseId);
      socket.off('discussion:created', onCreated);
      socket.off('discussion:updated', onUpdated);
      socket.off('discussion:deleted', onDeleted);
    };
  }, [courseId]);

  const handleCreateThread = async (e) => {
    e.preventDefault();
    setPosting(true);
    try {
      const res = await axiosClient.post(`/courses/${courseId}/discussions`, {
        title,
        content,
        materialId: attachMaterialId || null,
      });
      showToast(res.message, 'success');
      setTitle('');
      setContent('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleReply = async (e, threadId) => {
    e.preventDefault();
    const replyContent = replyTexts[threadId] || '';
    if (!replyContent.trim()) return;
    try {
      await axiosClient.post(`/discussions/${threadId}/replies`, {
        content: replyContent,
      });
      setReplyTexts((prev) => ({ ...prev, [threadId]: '' }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleResolve = async (threadId) => {
    try {
      const res = await axiosClient.patch(`/discussions/${threadId}/resolve`);
      showToast(res.message, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (threadId) => {
    if (!window.confirm('Bạn muốn xóa chủ đề thảo luận này?')) return;
    try {
      const res = await axiosClient.delete(`/discussions/${threadId}`);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const getMaterialTitle = (matId) => {
    if (!matId) return null;
    return materials.find((m) => String(m._id) === String(matId))?.title || null;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Form đặt câu hỏi mới */}
      <div className="lg:col-span-5 min-w-0">
        <form
          onSubmit={handleCreateThread}
          className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm"
        >
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-indigo-600" />
            Đặt câu hỏi / Thảo luận mới
          </h3>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
              Tiêu đề câu hỏi *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Thắc mắc về Middleware xác thực JWT..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {materials.length > 0 && (
            <div>
              <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Gắn với bài học (tùy chọn)
              </label>
              <select
                value={attachMaterialId}
                onChange={(e) => setAttachMaterialId(e.target.value)}
                className="w-full max-w-full truncate rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
              >
                <option value="">-- Thảo luận chung toàn lớp học --</option>
                {materials.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
              Nội dung chi tiết *
            </label>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Mô tả rõ vấn đề bạn đang gặp hoặc nội dung muốn trao đổi..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={posting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
          >
            <Send className="h-4 w-4" />
            {posting ? 'Đang gửi...' : 'Đăng lên diễn đàn lớp'}
          </button>
        </form>
      </div>

      {/* Danh sách chủ đề hỏi đáp */}
      <div className="lg:col-span-7 min-w-0 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 sm:px-5 py-3.5 shadow-sm">
          <span className="text-sm font-extrabold text-slate-800">
            Chủ đề trao đổi ({threads.length}) • Cập nhật thời gian thực
          </span>
          {materials.length > 0 && (
            <select
              value={filterMaterialId}
              onChange={(e) => setFilterMaterialId(e.target.value)}
              className="w-full sm:w-56 max-w-full truncate rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Tất cả bài giảng</option>
              {materials.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {threads.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            Chưa có câu hỏi nào. Hãy là người đầu tiên mở chủ đề thảo luận!
          </div>
        ) : (
          threads.map((t) => {
            const canManage =
              user &&
              (String(t.author?._id) === String(user._id) ||
                user.role === 'teacher' ||
                user.role === 'admin');
            const matName = getMaterialTitle(t.materialId);

            return (
              <div
                key={t._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-800">
                        {t.author?.fullName}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getRoleBadgeClass(
                          t.author?.role
                        )}`}
                      >
                        {getRoleLabel(t.author?.role)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(t.createdAt)}
                      </span>
                      {t.isResolved && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Đã giải đáp
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1.5 text-base font-extrabold text-slate-900">
                      {t.title}
                    </h4>
                    {matName && (
                      <p className="mt-0.5 text-[11px] font-semibold text-indigo-600">
                        Bài học: {matName}
                      </p>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleResolve(t._id)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                      >
                        {t.isResolved ? 'Mở lại' : 'Đã giải đáp'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t._id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Xóa chủ đề"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-sm text-slate-700 whitespace-pre-line break-words leading-relaxed">
                  {t.content}
                </p>

                {/* Danh sách phản hồi */}
                {t.replies?.length > 0 && (
                  <div className="space-y-2.5 border-l-2 border-indigo-200 pl-4 pt-2">
                    {t.replies.map((rep) => (
                      <div
                        key={rep._id}
                        className="rounded-xl bg-slate-50 border border-slate-100 p-3"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <CornerDownRight className="h-3.5 w-3.5 text-indigo-500" />
                          <span className="text-xs font-bold text-slate-900">
                            {rep.author?.fullName}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getRoleBadgeClass(
                              rep.author?.role
                            )}`}
                          >
                            {getRoleLabel(rep.author?.role)}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatDateTime(rep.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-700 whitespace-pre-line">
                          {rep.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Ô nhập phản hồi */}
                <form
                  onSubmit={(e) => handleReply(e, t._id)}
                  className="flex gap-2 pt-2"
                >
                  <input
                    type="text"
                    value={replyTexts[t._id] || ''}
                    onChange={(e) =>
                      setReplyTexts((prev) => ({ ...prev, [t._id]: e.target.value }))
                    }
                    placeholder="Viết câu trả lời hoặc góp ý..."
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-600 transition"
                  >
                    Trả lời
                  </button>
                </form>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default DiscussionBoard;
