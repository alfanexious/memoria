import { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  ChevronRight,
  Code,
  FileText,
  FileUp,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  List,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  Pilcrow,
  Quote,
} from 'lucide-react';
import type { BlockType } from '../../types/memoria.ts';

export interface SlashCommandItem {
  type: BlockType;
  label: string;
  hint: string;
  keywords: string;
}

const COMMANDS: SlashCommandItem[] = [
  { type: 'paragraph', label: 'Text', hint: 'Plain paragraph', keywords: 'text paragraph p' },
  { type: 'h1', label: 'Heading 1', hint: 'Large section heading', keywords: 'h1 heading 1' },
  { type: 'h2', label: 'Heading 2', hint: 'Medium heading', keywords: 'h2 heading 2' },
  { type: 'h3', label: 'Heading 3', hint: 'Small heading', keywords: 'h3 heading 3' },
  { type: 'todo', label: 'To-do list', hint: 'Track tasks with a checkbox', keywords: 'todo checkbox task' },
  { type: 'bullet_list', label: 'Bulleted list', hint: 'Simple bulleted list', keywords: 'bullet ul list' },
  { type: 'numbered_list', label: 'Numbered list', hint: 'Ordered numbered list', keywords: 'number ol list' },
  { type: 'toggle', label: 'Toggle list', hint: 'Collapsible details block', keywords: 'toggle accordion collapse' },
  { type: 'quote', label: 'Quote', hint: 'Editorial blockquote', keywords: 'quote blockquote' },
  { type: 'callout', label: 'Callout', hint: 'Highlight key thoughts', keywords: 'callout note info' },
  { type: 'code', label: 'Code', hint: 'Monospace code snippet', keywords: 'code pre snippet' },
  { type: 'divider', label: 'Divider', hint: 'Subtle horizontal rule', keywords: 'divider hr line' },
  { type: 'image', label: 'Image', hint: 'Embed offline image', keywords: 'image photo picture' },
  { type: 'file', label: 'File attachment', hint: 'Attach PDF or document', keywords: 'file pdf doc attachment' },
  { type: 'page_link', label: 'Sub-page', hint: 'Link or create a nested note', keywords: 'subpage page link note nested' },
];

function CommandIcon({ type }: { type: BlockType }) {
  const cls = 'h-4 w-4 text-[var(--text-secondary)]';
  switch (type) {
    case 'h1':
      return <Heading1 className={cls} strokeWidth={1.5} />;
    case 'h2':
      return <Heading2 className={cls} strokeWidth={1.5} />;
    case 'h3':
      return <Heading3 className={cls} strokeWidth={1.5} />;
    case 'todo':
      return <CheckSquare className={cls} strokeWidth={1.5} />;
    case 'bullet_list':
      return <List className={cls} strokeWidth={1.5} />;
    case 'numbered_list':
      return <ListOrdered className={cls} strokeWidth={1.5} />;
    case 'toggle':
      return <ChevronRight className={cls} strokeWidth={1.5} />;
    case 'quote':
      return <Quote className={cls} strokeWidth={1.5} />;
    case 'callout':
      return <MessageSquareQuote className={cls} strokeWidth={1.5} />;
    case 'code':
      return <Code className={cls} strokeWidth={1.5} />;
    case 'divider':
      return <Minus className={cls} strokeWidth={1.5} />;
    case 'image':
      return <ImageIcon className={cls} strokeWidth={1.5} />;
    case 'file':
      return <FileUp className={cls} strokeWidth={1.5} />;
    case 'page_link':
      return <FileText className={cls} strokeWidth={1.5} />;
    default:
      return <Pilcrow className={cls} strokeWidth={1.5} />;
  }
}

interface SlashMenuProps {
  query: string;
  position: { top: number; left: number };
  onSelect: (type: BlockType) => void;
  onClose: () => void;
}

export function SlashMenu({ query, position, onSelect, onClose }: SlashMenuProps) {
  const q = query.trim().toLowerCase();
  const filtered = COMMANDS.filter(
    (c) =>
      !q ||
      c.label.toLowerCase().includes(q) ||
      c.keywords.toLowerCase().includes(q)
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [onClose]);

  useEffect(() => {
    setActiveIndex(0);
  }, [q]);

  useEffect(() => {
    const el = document.querySelector('[role="option"][aria-selected="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (filtered.length === 0) {
        if (e.key === 'Escape') onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % filtered.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onSelect(filtered[activeIndex]?.type || filtered[0].type);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeIndex, filtered, onClose, onSelect]);

  return (
    <div
      ref={menuRef}
      style={{ top: position.top, left: position.left }}
      role="listbox"
      aria-label="Insert block"
      className="fixed z-40 max-h-72 w-64 overflow-y-auto rounded-md border border-[var(--border-hairline)] bg-[color-mix(in_srgb,var(--bg-surface)_50%,transparent)] p-1 shadow-lg backdrop-blur-md"
    >
      <div className="px-2 py-1 text-[11px] font-medium text-[var(--text-muted)]">
        Basic & Media Blocks
      </div>
      {filtered.length === 0 ? (
        <div className="px-2 py-3 text-xs text-[var(--text-muted)]">No matching blocks</div>
      ) : (
        filtered.map((item, idx) => (
          <button
            key={item.type}
            type="button"
            role="option"
            aria-selected={idx === activeIndex}
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(item.type);
            }}
            onMouseEnter={() => setActiveIndex(idx)}
            className={`flex w-full items-center gap-2.5 rounded px-2 py-1.5 text-left transition ${
              idx === activeIndex ? 'bg-[var(--bg-hover)]' : ''
            }`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border-hairline)] bg-[color-mix(in_srgb,var(--bg-subtle)_70%,transparent)]">
              <CommandIcon type={item.type} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-[var(--text-primary)]">
                {item.label}
              </span>
              <span className="block truncate text-[11px] text-[var(--text-muted)]">
                {item.hint}
              </span>
            </span>
          </button>
        ))
      )}
    </div>
  );
}
