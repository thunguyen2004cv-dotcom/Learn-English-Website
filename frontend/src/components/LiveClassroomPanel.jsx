import { useCallback, useEffect, useState } from 'react';
import {
  Radio,
  Video,
  Plus,
  Users,
  ExternalLink,
  Trash2,
  Play,
  Square,
  CheckCircle2,
  X,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { getSocket } from '../api/socketClient';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/helpers';

const LiveClassroomPanel = ({ courseId, isTeacher = false, onChanged }) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [sessions, setSessions] = useState([]);
  const [activeRoomSession, setActiveRoomSession] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    scheduledStart: '',
    durationMinutes: 60,
    externalMeetingUrl: '',
  });
  const [creating, setCreating] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      const res = await axiosClient.get(`/courses/${courseId}/live-sessions`);
      setSessions(res.data || []);
    } catch {
      // ignore
    }
  }, [courseId]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    const socket = getSocket();
    socket.emit('course:join', courseId);

    const onUpdated = (updated) => {
      setSessions((prev) => {
        const exists = prev.some((s) => s._id === updated._id);
        return exists
          ? prev.map((s) => (s._id === updated._id ? updated : s))
          : [updated, ...prev];
      });
      onChanged?.();
    };

    const onDeleted = ({ _id }) => {
      setSessions((prev) => prev.filter((s) => s._id !== _id));
      setActiveRoomSession((cur) => (cur?._id === _id ? null : cur));
      onChanged?.();
    };

    socket.on('live:updated', onUpdated);
    socket.on('live:deleted', onDeleted);

    return () => {
      socket.emit('course:leave', courseId);
      socket.off('live:updated', onUpdated);
      socket.off('live:deleted', onDeleted);
    };
  }, [courseId, onChanged]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await axiosClient.post(`/courses/${courseId}/live-sessions`, form);
      showToast(res.message, 'success');
      setForm({
        title: '',
        description: '',
        scheduledStart: '',
        durationMinutes: 60,
        externalMeetingUrl: '',
      });
      loadSessions();
      onChanged?.();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (sessionId, status) => {
    try {
      const res = await axiosClient.patch(`/live-sessions/${sessionId}/status`, { status });
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleJoinRoom = async (session) => {
    try {
      const res = await axiosClient.post(`/live-sessions/${session._id}/join`);
      showToast(res.message, 'success');
      setActiveRoomSession(res.data);
      loadSessions();
      onChanged?.();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (sessionId) => {
    if (!window.confirm('Xóa lịch phòng học trực tiếp này?')) return;
    try {
      const res = await axiosClient.delete(`/live-sessions/${sessionId}`);
      showToast(res.message, 'success');
      loadSessions();
      onChanged?.();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Khung Video Call WebRTC Jitsi nhúng trực tiếp khi đang ở trong phòng */}
      {activeRoomSession && (
        <div className="rounded-3xl border-2 border-indigo-600 bg-slate-900 p-4 sm:p-6 text-white shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-700">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-extrabold animate-pulse">
                <Radio className="h-3.5 w-3.5" />
                PHÒNG HỌC TRỰC TIẾP
              </span>
              <h3 className="text-base font-extrabold">{activeRoomSession.title}</h3>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={
                  activeRoomSession.externalMeetingUrl ||
                  `https://meet.jit.si/${activeRoomSession.roomCode}`
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25"
              >
                Mở tab riêng <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setActiveRoomSession(null)}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold hover:bg-rose-700"
              >
                <X className="h-4 w-4" />
                Rời phòng
              </button>
            </div>
          </div>

          <div className="mt-4 aspect-video w-full overflow-hidden rounded-2xl bg-black">
            <iframe
              src={`https://meet.jit.si/${activeRoomSession.roomCode}#userInfo.displayName="${encodeURIComponent(
                user?.fullName || 'EduClass Member'
              )}"`}
              title={activeRoomSession.title}
              allow="camera; microphone; fullscreen; display-capture; autoplay"
              className="h-full w-full border-0"
            />
          </div>
          <p className="mt-3 text-xs text-slate-300">
            ✅ Hệ thống đã tự động ghi nhận điểm danh của bạn ({user?.fullName}) vào sổ chuyên cần lớp học. Hỗ trợ Camera, Micro, Chia sẻ màn hình và Giơ tay trực tiếp.
          </p>
        </div>
      )}

      <div className={`grid gap-6 ${isTeacher ? 'lg:grid-cols-12' : ''}`}>
        {/* Form tạo lịch dành cho Giảng viên */}
        {isTeacher && (
          <div className="lg:col-span-5 min-w-0">
            <form
              onSubmit={handleCreate}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm"
            >
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Plus className="h-5 w-5 text-indigo-600" />
                Tạo lịch Phòng học Trực tiếp
              </h3>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Chủ đề buổi học *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="VD: Buổi học trực tuyến Tuần 5 - Demo Socket.io"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Thời gian bắt đầu *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.scheduledStart}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, scheduledStart: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Thời lượng (phút)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={300}
                    value={form.durationMinutes}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, durationMinutes: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Link Google Meet / Zoom ngoài (tùy chọn)
                </label>
                <input
                  type="url"
                  value={form.externalMeetingUrl}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, externalMeetingUrl: e.target.value }))
                  }
                  placeholder="Để trống để dùng phòng Video WebRTC tích hợp sẵn"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Nội dung chuẩn bị
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Dặn dò sinh viên chuẩn bị câu hỏi hoặc cài đặt công cụ..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                {creating ? 'Đang tạo phòng...' : 'Tạo lịch học trực tiếp'}
              </button>
            </form>
          </div>
        )}

        {/* Danh sách các buổi học trực tiếp */}
        <div className={isTeacher ? 'lg:col-span-7 min-w-0 space-y-4' : 'min-w-0 space-y-4'}>
          {sessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
              Chưa có lịch phòng học trực tiếp nào trong lớp học này.
            </div>
          ) : (
            sessions.map((s) => {
              const isAttended = (s.attendees || []).some(
                (a) => String(a.student?._id || a.student) === String(user?._id)
              );

              return (
                <div
                  key={s._id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        {s.status === 'live' && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-0.5 text-xs font-extrabold text-rose-700">
                            <Radio className="h-3.5 w-3.5 animate-pulse" />
                            ĐANG DIỄN RA
                          </span>
                        )}
                        {s.status === 'scheduled' && (
                          <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-800">
                            Sắp diễn ra
                          </span>
                        )}
                        {s.status === 'ended' && (
                          <span className="rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold text-slate-600">
                            Đã kết thúc
                          </span>
                        )}
                        {!isTeacher && isAttended && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã điểm danh
                          </span>
                        )}
                      </div>

                      <h4 className="mt-2 text-lg font-extrabold text-slate-900">{s.title}</h4>
                      <p className="mt-1 text-xs text-slate-500">
                        Thời gian: {formatDateTime(s.scheduledStart)} • Thời lượng:{' '}
                        {s.durationMinutes} phút
                      </p>
                      {s.description && (
                        <p className="mt-2 text-sm text-slate-600">{s.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {s.status !== 'ended' && (
                        <button
                          type="button"
                          onClick={() => handleJoinRoom(s)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 transition"
                        >
                          <Video className="h-4 w-4" />
                          {isTeacher ? 'Mở phòng giảng dạy' : 'Vào lớp & Điểm danh'}
                        </button>
                      )}

                      {isTeacher && s.status === 'scheduled' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(s._id, 'live')}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Phát trực tiếp
                        </button>
                      )}

                      {isTeacher && s.status === 'live' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(s._id, 'ended')}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
                        >
                          <Square className="h-3.5 w-3.5" />
                          Kết thúc
                        </button>
                      )}

                      {isTeacher && (
                        <button
                          type="button"
                          onClick={() => handleDelete(s._id)}
                          className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Danh sách điểm danh tự động */}
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                      <Users className="h-4 w-4 text-emerald-600" />
                      Sinh viên đã điểm danh tự động ({s.attendees?.length || 0})
                    </div>
                    {isTeacher && s.attendees?.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {s.attendees.map((att, idx) => (
                          <span
                            key={idx}
                            className="rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                          >
                            {att.student?.fullName || 'Sinh viên'} (
                            {formatDateTime(att.firstJoinedAt)})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default LiveClassroomPanel;
