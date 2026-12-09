import { useState } from 'react';
import { Sparkles, Send, Bot } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import MarkdownRenderer from './MarkdownRenderer';

const QUICK_PROMPTS = [
  'Tóm tắt ý chính của bài học đang xem',
  'Tổng quan lộ trình kiến thức của khóa học này',
  'Gợi ý cách ôn tập hiệu quả để đạt điểm cao bài tập & trắc nghiệm',
];

const AiTutorPanel = ({ courseId, selectedMaterial }) => {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Xin chào! Mình là **Trợ giảng Ảo AI** của lớp học. Bạn có thể nhờ mình tóm tắt nhanh bài giảng đang mở hoặc đặt câu hỏi về bất kỳ khái niệm nào trong học liệu nhé!',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendQuestion = async (questionText) => {
    const clean = String(questionText || '').trim();
    if (!clean || loading) return;

    setMessages((prev) => [...prev, { role: 'user', content: clean }]);
    setInput('');
    setLoading(true);

    try {
      const res = await axiosClient.post(`/ai/courses/${courseId}/tutor`, {
        question: clean,
        materialId: selectedMaterial?._id || null,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data?.answer || 'Mình đã ghi nhận câu hỏi của bạn.',
          provider: res.data?.provider,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `⚠️ Không thể kết nối Trợ giảng AI: ${err.message}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-w-0 rounded-2xl border border-indigo-200 bg-white shadow-sm overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-4 sm:px-5 py-4 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold">Trợ giảng Ảo AI (24/7)</h3>
            <p className="truncate text-[11px] text-indigo-100">
              {selectedMaterial
                ? `Ngữ cảnh: ${selectedMaterial.title}`
                : 'Ngữ cảnh toàn bộ đề cương khóa học'}
            </p>
          </div>
        </div>
        <Sparkles className="h-5 w-5 shrink-0 text-amber-300" />
      </div>

      {/* Gợi ý câu hỏi nhanh */}
      <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => sendQuestion(p)}
            className="shrink-0 whitespace-nowrap rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 transition"
          >
            ✨ {p}
          </button>
        ))}
      </div>

      {/* Lịch sử hội thoại */}
      <div className="max-h-96 overflow-y-auto p-4 space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${
                m.role === 'user'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-800 border border-slate-200/80'
              }`}
            >
              {m.role === 'user' ? (
                <p className="whitespace-pre-line">{m.content}</p>
              ) : (
                <MarkdownRenderer content={m.content} />
              )}
            </div>
          </div>
        ))}
        {loading && (
          <p className="text-xs font-semibold text-indigo-600 animate-pulse px-2">
            Trợ giảng AI đang phân tích học liệu...
          </p>
        )}
      </div>

      {/* Khung nhập câu hỏi */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex gap-2 border-t border-slate-100 p-3 bg-white"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Hỏi AI về nội dung bài học, khái niệm hoặc cách làm bài..."
          className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Send className="h-3.5 w-3.5" />
          Hỏi AI
        </button>
      </form>
    </div>
  );
};

export default AiTutorPanel;
