import { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Clock,
  Code,
  FileUp,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Minus,
  PanelRightClose,
  Pilcrow,
  Quote,
  Redo2,
  Strikethrough,
  Type,
  Underline,
  Undo2,
} from 'lucide-react';
import type { Block, BlockType, TextAlign } from '../../types/memoria.ts';

interface VerticalToolbarProps {
  activeBlock: Block | null;
  currentFont: string;
  systemFonts: string[];
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSetBlockType: (type: BlockType) => void;
  onSetAlign: (align: TextAlign) => void;
  onSelectFont: (font: string) => void;
  onInsertMedia: (kind: 'image' | 'file') => void;
  onOpenHistory: () => void;
  onClose: () => void;
}

export function VerticalToolbar({
  activeBlock,
  currentFont,
  systemFonts,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSetBlockType,
  onSetAlign,
  onSelectFont,
  onInsertMedia,
  onOpenHistory,
  onClose,
}: VerticalToolbarProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const fontMenuRef = useRef<HTMLDivElement>(null);
  const [fontOpen, setFontOpen] = useState(false);
  const [fontQuery, setFontQuery] = useState('');

  useEffect(() => {
    if (!fontOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!fontMenuRef.current?.contains(e.target as Node)) {
        setFontOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFontOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [fontOpen]);

  // Roving tabindex fallback when native focusgroup is unsupported
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || 'focusGroup' in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>('button[data-tb]'));
    const items = getItems();
    items.forEach((b, i) => {
      b.tabIndex = i === 0 ? 0 : -1;
    });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLButtonElement;
      if (target?.dataset?.tb) {
        getItems().forEach((b) => {
          b.tabIndex = b === target ? 0 : -1;
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const list = getItems();
      const idx = list.indexOf(document.activeElement as HTMLButtonElement);
      if (idx === -1) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        list[(idx + 1) % list.length]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        list[(idx - 1 + list.length) % list.length]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        list[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        list[list.length - 1]?.focus();
      }
    };

    bar.addEventListener('focusin', onFocusIn);
    bar.addEventListener('keydown', onKeyDown);
    return () => {
      bar.removeEventListener('focusin', onFocusIn);
      bar.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const execFormat = (cmd: string) => {
    document.execCommand(cmd, false);
  };

  const filteredFonts = systemFonts
    .filter((f) => f.toLowerCase().includes(fontQuery.trim().toLowerCase()))
    .slice(0, 60);

  const btnCls =
    'memoria-hover flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)]';

  return (
    <aside className="no-print fixed top-1/2 right-4 z-20 hidden max-h-[calc(100dvh-5rem)] -translate-y-1/2 lg:flex">
      <div
        ref={barRef}
        role="toolbar"
        aria-orientation="vertical"
        aria-label="Formatting toolbar"
        {...({ focusgroup: 'toolbar wrap block' } as Record<string, string>)}
        className="flex flex-col items-center gap-1 overflow-y-auto bg-[var(--bg-canvas)] px-1.5 py-2.5"
      >
        <button
          type="button"
          data-tb="1"
          onClick={onClose}
          title="Hide toolbar (Cmd/Ctrl + ])"
          aria-label="Hide toolbar"
          className={btnCls}
        >
          <PanelRightClose className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>

        <span role="separator" aria-orientation="horizontal" className="my-0.5 h-px w-6 bg-[var(--border-hairline)]" />

        <div role="group" aria-label="History" className="flex flex-col gap-0.5">
          <button
            type="button"
            data-tb="1"
            onClick={() => canUndo && onUndo()}
            aria-disabled={!canUndo}
            title="Undo (Cmd/Ctrl + Z)"
            aria-label="Undo"
            className={`${btnCls} ${!canUndo ? 'opacity-35' : ''}`}
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            data-tb="1"
            onClick={() => canRedo && onRedo()}
            aria-disabled={!canRedo}
            title="Redo (Cmd/Ctrl + Shift + Z)"
            aria-label="Redo"
            className={`${btnCls} ${!canRedo ? 'opacity-35' : ''}`}
          >
            <Redo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            data-tb="1"
            onClick={onOpenHistory}
            title="Version History"
            aria-label="Version History"
            className={btnCls}
          >
            <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-0.5 h-px w-6 bg-[var(--border-hairline)]" />

        <div role="group" aria-label="Block style" className="flex flex-col gap-0.5">
          {(
            [
              { type: 'paragraph', icon: Pilcrow, label: 'Paragraph' },
              { type: 'h1', icon: Heading1, label: 'Heading 1' },
              { type: 'h2', icon: Heading2, label: 'Heading 2' },
              { type: 'h3', icon: Heading3, label: 'Heading 3' },
            ] as const
          ).map(({ type, icon: Icon, label }) => (
            <button
              key={type}
              type="button"
              data-tb="1"
              aria-pressed={activeBlock?.type === type}
              onClick={() => onSetBlockType(type)}
              title={label}
              aria-label={label}
              className={btnCls}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          ))}
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-0.5 h-px w-6 bg-[var(--border-hairline)]" />

        <div
          role="group"
          aria-label="Text formatting"
          className="flex flex-col gap-0.5"
          onMouseDown={(e) => e.preventDefault()}
        >
          <button type="button" data-tb="1" onClick={() => execFormat('bold')} title="Bold" aria-label="Bold" className={btnCls}>
            <Bold className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button type="button" data-tb="1" onClick={() => execFormat('italic')} title="Italic" aria-label="Italic" className={btnCls}>
            <Italic className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button type="button" data-tb="1" onClick={() => execFormat('underline')} title="Underline" aria-label="Underline" className={btnCls}>
            <Underline className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button type="button" data-tb="1" onClick={() => execFormat('strikeThrough')} title="Strikethrough" aria-label="Strikethrough" className={btnCls}>
            <Strikethrough className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-0.5 h-px w-6 bg-[var(--border-hairline)]" />

        <div role="group" aria-label="Lists" className="flex flex-col gap-0.5">
          <button
            type="button"
            data-tb="1"
            aria-pressed={activeBlock?.type === 'bullet_list'}
            onClick={() => onSetBlockType('bullet_list')}
            title="Bullet List"
            aria-label="Bullet List"
            className={btnCls}
          >
            <List className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            data-tb="1"
            aria-pressed={activeBlock?.type === 'numbered_list'}
            onClick={() => onSetBlockType('numbered_list')}
            title="Numbered List"
            aria-label="Numbered List"
            className={btnCls}
          >
            <ListOrdered className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            data-tb="1"
            aria-pressed={activeBlock?.type === 'todo'}
            onClick={() => onSetBlockType('todo')}
            title="To-do Checkbox"
            aria-label="To-do Checkbox"
            className={btnCls}
          >
            <CheckSquare className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-0.5 h-px w-6 bg-[var(--border-hairline)]" />

        <div role="group" aria-label="Alignment" className="flex flex-col gap-0.5">
          {(
            [
              { align: 'left', icon: AlignLeft, label: 'Align Left' },
              { align: 'center', icon: AlignCenter, label: 'Align Center' },
              { align: 'right', icon: AlignRight, label: 'Align Right' },
              { align: 'justify', icon: AlignJustify, label: 'Justify' },
            ] as const
          ).map(({ align, icon: Icon, label }) => (
            <button
              key={align}
              type="button"
              data-tb="1"
              aria-pressed={(activeBlock?.align ?? 'left') === align}
              onClick={() => onSetAlign(align)}
              title={label}
              aria-label={label}
              className={btnCls}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          ))}
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-0.5 h-px w-6 bg-[var(--border-hairline)]" />

        <div role="group" aria-label="Insert" className="flex flex-col gap-0.5">
          <button type="button" data-tb="1" onClick={() => onSetBlockType('quote')} title="Quote" aria-label="Quote" className={btnCls}>
            <Quote className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button type="button" data-tb="1" onClick={() => onSetBlockType('code')} title="Code block" aria-label="Code block" className={btnCls}>
            <Code className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button type="button" data-tb="1" onClick={() => onSetBlockType('divider')} title="Divider" aria-label="Divider" className={btnCls}>
            <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button type="button" data-tb="1" onClick={() => onInsertMedia('image')} title="Insert Image" aria-label="Insert Image" className={btnCls}>
            <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button type="button" data-tb="1" onClick={() => onInsertMedia('file')} title="Attach Document" aria-label="Attach Document" className={btnCls}>
            <FileUp className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-0.5 h-px w-6 bg-[var(--border-hairline)]" />

        <button
          type="button"
          data-tb="1"
          aria-expanded={fontOpen}
          onClick={() => setFontOpen((v) => !v)}
          title={`Font: ${currentFont}`}
          aria-label="Choose font"
          className={btnCls}
        >
          <Type className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>

      {/* System Font Picker Popover */}
      {fontOpen && (
        <div
          ref={fontMenuRef}
          className="font-ui absolute top-12 right-12 z-40 w-60 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 shadow-xl"
        >
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              System & Editorial Fonts
            </span>
          </div>
          <input
            type="search"
            value={fontQuery}
            onChange={(e) => setFontQuery(e.target.value)}
            placeholder="Filter fonts…"
            className="mb-1.5 w-full rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none"
          />
          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {filteredFonts.map((font) => (
              <button
                key={font}
                type="button"
                style={{ fontFamily: `"${font}", serif` }}
                onClick={() => {
                  onSelectFont(font);
                  setFontOpen(false);
                }}
                className={`memoria-hover flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs ${
                  currentFont === font
                    ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <span className="truncate">{font}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
