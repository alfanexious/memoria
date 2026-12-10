import { useEffect, useState } from 'react';
import { Bold, Code, Highlighter, Italic, Strikethrough, Underline } from 'lucide-react';
import { escapeHtml } from '../../utils/assetHelpers.ts';

interface SelectionToolbarProps {
  containerRef: React.RefObject<HTMLElement | null>;
}

const TOOLBAR_ACTIONS = [
  { id: 'bold', label: 'Bold', title: 'Bold (Cmd/Ctrl+B)', cmd: 'bold', Icon: Bold },
  { id: 'italic', label: 'Italic', title: 'Italic (Cmd/Ctrl+I)', cmd: 'italic', Icon: Italic },
  { id: 'underline', label: 'Underline', title: 'Underline (Cmd/Ctrl+U)', cmd: 'underline', Icon: Underline },
  { id: 'strike', label: 'Strikethrough', title: 'Strikethrough', cmd: 'strikeThrough', Icon: Strikethrough },
  { id: 'code', label: 'Inline code', title: 'Inline code', cmd: 'code', Icon: Code },
  { id: 'highlight', label: 'Highlight', title: 'Highlight', cmd: 'hiliteColor', val: 'rgba(250, 204, 21, 0.28)', Icon: Highlighter },
] as const;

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

  const handleAction = (cmd: string, value?: string) => {
    if (cmd === 'code') {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;
      const safe = escapeHtml(sel.toString());
      document.execCommand(
        'insertHTML',
        false,
        `<code class="rounded bg-black/5 px-1 py-0.5 font-mono text-[0.88em] dark:bg-white/10">${safe}</code>`
      );
      return;
    }
    document.execCommand(cmd, false, value);
  };

  return (
    <div
      style={{ top: coords.top, left: coords.left }}
      role="toolbar"
      aria-label="Text formatting"
      onMouseDown={(e) => e.preventDefault()}
      className="fixed z-40 flex items-center gap-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-md no-print"
    >
      {TOOLBAR_ACTIONS.map(({ id, label, title, cmd, Icon, ...rest }) => (
        <button
          key={id}
          type="button"
          onClick={() => handleAction(cmd, 'val' in rest ? rest.val : undefined)}
          title={title}
          aria-label={label}
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
        >
          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      ))}
    </div>
  );
}
