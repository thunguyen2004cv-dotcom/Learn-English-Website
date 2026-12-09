/**
 * Trình hiển thị Markdown học thuật gọn nhẹ & an toàn (tiêu đề, in đậm, danh sách, code block)
 */
const renderInline = (text) => {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-indigo-700 break-words"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
};

const MarkdownRenderer = ({ content = '' }) => {
  if (!content) return null;

  const segments = String(content).split(/(```[\s\S]*?```)/g);

  return (
    <div className="min-w-0 max-w-full space-y-3 text-sm leading-relaxed text-slate-800 break-words">
      {segments.map((seg, sIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const raw = seg.slice(3, -3).replace(/^[a-zA-Z]+\n/, '');
          return (
            <pre
              key={sIdx}
              className="max-w-full overflow-x-auto rounded-xl bg-slate-900 p-3.5 sm:p-4 font-mono text-xs leading-relaxed text-slate-100 shadow-inner"
            >
              <code>{raw.trim()}</code>
            </pre>
          );
        }

        const lines = seg.split('\n');
        return (
          <div key={sIdx} className="space-y-2">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;

              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="pt-2 text-base font-extrabold text-slate-900">
                    {renderInline(trimmed.slice(4))}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h3 key={lIdx} className="pt-2 text-lg font-extrabold text-slate-900">
                    {renderInline(trimmed.slice(3))}
                  </h3>
                );
              }
              if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                    <span>{renderInline(trimmed.slice(2))}</span>
                  </div>
                );
              }
              return <p key={lIdx}>{renderInline(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};

export default MarkdownRenderer;
