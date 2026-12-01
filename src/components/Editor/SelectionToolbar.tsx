import { useEffect, useState } from 'react';
import { Bold, Code, Highlighter, Italic, Strikethrough, Underline } from 'lucide-react';

interface SelectionToolbarProps {
  containerRef: React.RefObject<HTMLElement | null>;
}

export function SelectionToolbar({ containerRef }: SelectionToolbarProps) {
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const updatePosition = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        setCoords(null);
        return;
      }
      const anchor = sel.anchorNode;
      if (!anchor || !containerRef.current?.contains(anchor)) {
        setCoords(null);
        return;
      }
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (!rect.width) {
        setCoords(null);
        return;
      }
      setCoords({
        top: Math.max(8, rect.top - 42),
        left: Math.min(window.innerWidth - 220, Math.max(12, rect.left + rect.width / 2 - 105)),
      });
    };

    document.addEventListener('selectionchange', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('selectionchange', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [containerRef]);

  if (!coords) return null;

  const applyCommand = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
  };

  const wrapInlineCode = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString();
    document.execCommand(
      'insertHTML',
      false,
      `<code class="rounded bg-black/5 px-1 py-0.5 font-mono text-[0.88em] dark:bg-white/10">${text}</code>`
    );
  };

  return (
    <div
      style={{ top: coords.top, left: coords.left }}
      role="toolbar"
      aria-label="Text formatting"
      onMouseDown={(e) => e.preventDefault()}
      className="fixed z-40 flex items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-md no-print"
    >
      <button
        type="button"
        onClick={() => applyCommand('bold')}
        title="Bold (Cmd/Ctrl+B)"
        aria-label="Bold"
        className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
      >
        <Bold className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        onClick={() => applyCommand('italic')}
        title="Italic (Cmd/Ctrl+I)"
        aria-label="Italic"
        className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
      >
        <Italic className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        onClick={() => applyCommand('underline')}
        title="Underline (Cmd/Ctrl+U)"
        aria-label="Underline"
        className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
      >
        <Underline className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        onClick={() => applyCommand('strikeThrough')}
        title="Strikethrough"
        aria-label="Strikethrough"
        className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
      >
        <Strikethrough className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        onClick={wrapInlineCode}
        title="Inline code"
        aria-label="Inline code"
        className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
      >
        <Code className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
      <button
        type="button"
        onClick={() => applyCommand('hiliteColor', 'rgba(250, 204, 21, 0.28)')}
        title="Highlight"
        aria-label="Highlight"
        className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
      >
        <Highlighter className="h-3.5 w-3.5" strokeWidth={1.75} />
      </button>
    </div>
  );
}
