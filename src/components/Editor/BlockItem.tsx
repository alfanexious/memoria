import {
  lazy,
  memo,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  GripVertical,
  Info,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Block, BlockType, Page, StoredAsset } from '../../types/memoria.ts';
import { formatBytes, stripHtml } from '../../utils/assetHelpers.ts';
import { findFlaggedWords, ignoreSpellWord } from '../../utils/spellcheck.ts';

const ImageDrawModal = lazy(() =>
  import('./ImageDrawModal.tsx').then((m) => ({ default: m.ImageDrawModal }))
);

// Shared map so all blocks contribute spellcheck ranges into one CSS Highlight, batched per animation frame
const spellHighlightMap = new Map<string, Range[]>();
let spellSyncRaf: number | null = null;

function syncGlobalSpellHighlight() {
  if (spellSyncRaf !== null) return;
  spellSyncRaf = window.requestAnimationFrame(() => {
    spellSyncRaf = null;
    const g = globalThis as unknown as {
      CSS?: { highlights?: Map<string, Set<Range>> };
      Highlight?: new (...ranges: Range[]) => Set<Range>;
    };
    if (!g.CSS?.highlights || !g.Highlight) return;
    const allRanges: Range[] = [];
    for (const ranges of spellHighlightMap.values()) {
      allRanges.push(...ranges);
    }
    if (allRanges.length === 0) {
      g.CSS.highlights.delete('memoria-spell');
    } else {
      g.CSS.highlights.set('memoria-spell', new g.Highlight(...allRanges));
    }
  });
}

interface BlockItemProps {
  block: Block;
  index: number;
  listNumber: number;
  asset?: StoredAsset;
  isSelected: boolean;
  shouldFocus: boolean;
  onFocusBlock: () => void;
  onFocused: () => void;
  onChange: (partial: Partial<Block>) => void;
  onConvertType: (type: BlockType, clearContent?: boolean, nextContent?: string) => void;
  onInsertBelow: (nextType?: BlockType) => void;
  onInsertAbove: () => void;
  onDeleteBlock: () => void;
  onFocusPrev: () => void;
  onFocusNext: () => void;
  onOpenSlash: (rect: DOMRect, query: string) => void;
  onCloseSlash: () => void;
  onDragStartBlock: (index: number) => void;
  onDropBlock: (targetIndex: number) => void;
  onPickAsset: (type: 'image' | 'file') => void;
  onReplaceImage: (file: File) => void;
  currentPageId: string;
  allPages: Page[];
  onOpenLinkedPage: (id: string) => void;
  onCreateLinkedPage: (title: string) => Page;
}

const MARKDOWN_TRIGGERS: { prefix: string; type: BlockType }[] = [
  { prefix: '### ', type: 'h3' },
  { prefix: '## ', type: 'h2' },
  { prefix: '# ', type: 'h1' },
  { prefix: '- ', type: 'bullet_list' },
  { prefix: '* ', type: 'bullet_list' },
  { prefix: '1. ', type: 'numbered_list' },
  { prefix: '[] ', type: 'todo' },
  { prefix: '[ ] ', type: 'todo' },
  { prefix: '> ', type: 'quote' },
  { prefix: '--- ', type: 'divider' },
];

function BlockItemInner({
  block,
  index,
  listNumber,
  asset,
  isSelected,
  shouldFocus,
  onFocusBlock,
  onFocused,
  onChange,
  onConvertType,
  onInsertBelow,
  onInsertAbove,
  onDeleteBlock,
  onFocusPrev,
  onFocusNext,
  onOpenSlash,
  onCloseSlash,
  onDragStartBlock,
  onDropBlock,
  onPickAsset,
  onReplaceImage,
  currentPageId,
  allPages,
  onOpenLinkedPage,
  onCreateLinkedPage,
}: BlockItemProps) {
  const editableRef = useRef<HTMLDivElement>(null);
  const blockMenuRef = useRef<HTMLDivElement>(null);
  const spellPopoverRef = useRef<HTMLDivElement>(null);
  const spellCloseTimerRef = useRef<number | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawOpen, setDrawOpen] = useState(false);
  const [linkQuery, setLinkQuery] = useState('');
  const [activeSpellWord, setActiveSpellWord] = useState<{
    word: string;
    suggestions: string[];
    rect: { top: number; left: number };
  } | null>(null);
  const [spellTick, setSpellTick] = useState(0);

  // Close block options & word suggestion popovers on outside click
  useEffect(() => {
    if (!menuOpen && !activeSpellWord) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menuOpen && !blockMenuRef.current?.contains(target)) {
        setMenuOpen(false);
      }
      if (activeSpellWord && !spellPopoverRef.current?.contains(target)) {
        setActiveSpellWord(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [menuOpen, activeSpellWord]);

  // Sync innerHTML only when block identity/type changes or when cleared externally
  useEffect(() => {
    const el = editableRef.current;
    if (!el) return;
    if (document.activeElement !== el || el.innerHTML !== block.content) {
      if (document.activeElement !== el) {
        el.innerHTML = block.content;
      } else if (block.content === '' && el.innerHTML !== '') {
        el.innerHTML = '';
      }
    }
  }, [block.id, block.type, block.content]);

  useEffect(() => {
    if (!shouldFocus) return;
    const el = editableRef.current;
    if (el) {
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    onFocused();
  }, [shouldFocus, onFocused]);

  const handleInput = () => {
    const el = editableRef.current;
    if (!el) return;
    const html = el.innerHTML;
    const plain = el.textContent || '';

    // Instant Markdown & sub-page triggers (preserve focus via onConvertType)
    if (block.type === 'paragraph') {
      if (plain === '---') {
        el.innerHTML = '';
        onConvertType('divider', true);
        return;
      }
      if (plain === '[[') {
        el.innerHTML = '';
        onConvertType('page_link', true);
        return;
      }
      for (const trigger of MARKDOWN_TRIGGERS) {
        if (plain.startsWith(trigger.prefix)) {
          const rest = plain.slice(trigger.prefix.length);
          el.textContent = rest;
          onConvertType(trigger.type, false, rest);
          return;
        }
      }
    }

    // Slash menu detection
    if (plain.startsWith('/')) {
      const rect = el.getBoundingClientRect();
      onOpenSlash(rect, plain.slice(1));
    } else {
      onCloseSlash();
    }

    onChange({ content: html });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertText', false, '\t');
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
      const plain = editableRef.current?.textContent || '';
      if (plain.startsWith('/')) return;
      e.preventDefault();
      onCloseSlash();

      // Google Docs-style Enter at start of non-empty line: push current block down with cursor
      const sel = window.getSelection();
      let atStart = false;
      if (sel && sel.isCollapsed && sel.rangeCount > 0 && editableRef.current) {
        const range = sel.getRangeAt(0);
        const preRange = document.createRange();
        preRange.selectNodeContents(editableRef.current);
        preRange.setEnd(range.startContainer, range.startOffset);
        atStart = preRange.toString().length === 0;
      }
      if (atStart && plain.length > 0) {
        onInsertAbove();
        return;
      }

      const isListType =
        block.type === 'bullet_list' ||
        block.type === 'numbered_list' ||
        block.type === 'todo';
      if (isListType) {
        if (plain.trim() === '') {
          onConvertType('paragraph', true);
        } else {
          onInsertBelow(block.type);
        }
        return;
      }

      onInsertBelow('paragraph');
    } else if (e.key === 'Backspace') {
      const plain = editableRef.current?.textContent || '';
      if (plain === '') {
        e.preventDefault();
        if (block.type !== 'paragraph') {
          onConvertType('paragraph', true);
        } else {
          onDeleteBlock();
        }
      }
    } else if (e.key === 'ArrowUp' && !e.shiftKey) {
      const sel = window.getSelection();
      if (sel && sel.anchorOffset === 0) {
        onFocusPrev();
      }
    } else if (e.key === 'ArrowDown' && !e.shiftKey) {
      const el = editableRef.current;
      const sel = window.getSelection();
      if (el && sel && sel.anchorOffset === (el.textContent?.length ?? 0)) {
        onFocusNext();
      }
    }
  };

  const alignClass =
    block.align === 'center'
      ? 'text-center'
      : block.align === 'right'
        ? 'text-right'
        : block.align === 'justify'
          ? 'text-justify'
          : 'text-left';

  const blockStyleClass = (() => {
    switch (block.type) {
      case 'h1':
        return `font-display text-3xl font-normal tracking-tight mt-4 mb-1 leading-tight text-[var(--text-primary)] ${alignClass}`;
      case 'h2':
        return `font-display text-2xl font-normal tracking-tight mt-3 mb-1 leading-snug text-[var(--text-primary)] ${alignClass}`;
      case 'h3':
        return `font-display text-xl font-normal mt-2 mb-0.5 leading-snug text-[var(--text-primary)] ${alignClass}`;
      case 'quote':
        return `border-l-[2px] border-[var(--text-muted)] pl-3.5 italic text-[var(--text-secondary)] text-[17px] leading-[1.65] ${alignClass}`;
      case 'code':
        return 'font-mono-code text-[13px] leading-relaxed';
      default:
        return `text-[17px] leading-[1.7] ${alignClass}`;
    }
  })();

  const isSpellCheckable =
    block.type !== 'code' &&
    block.type !== 'divider' &&
    block.type !== 'image' &&
    block.type !== 'file' &&
    block.type !== 'page_link';
  const flaggedWords = useMemo(
    () => (isSpellCheckable ? findFlaggedWords(stripHtml(block.content)) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isSpellCheckable, block.content, spellTick]
  );

  // Cleanup hover close timer on unmount
  useEffect(() => {
    return () => {
      if (spellCloseTimerRef.current) window.clearTimeout(spellCloseTimerRef.current);
    };
  }, []);

  // Register inline red dotted underline ranges via CSS Custom Highlight API (debounced during typing)
  useEffect(() => {
    const el = editableRef.current;
    if (!el || flaggedWords.length === 0) {
      spellHighlightMap.delete(block.id);
      syncGlobalSpellHighlight();
      return;
    }

    const timer = window.setTimeout(() => {
      const flaggedSet = new Set(flaggedWords.map((w) => w.word.toLowerCase()));
      const ranges: Range[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const text = node.textContent || '';
        const regex = /[A-Za-z']+/g;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(text)) !== null) {
          if (flaggedSet.has(match[0].toLowerCase())) {
            const r = document.createRange();
            r.setStart(node, match.index);
            r.setEnd(node, match.index + match[0].length);
            ranges.push(r);
          }
        }
      }

      spellHighlightMap.set(block.id, ranges);
      syncGlobalSpellHighlight();
    }, 180);

    return () => {
      window.clearTimeout(timer);
      spellHighlightMap.delete(block.id);
      syncGlobalSpellHighlight();
    };
  }, [block.id, block.content, block.type, flaggedWords]);

  const scheduleSpellClose = () => {
    if (spellCloseTimerRef.current) window.clearTimeout(spellCloseTimerRef.current);
    spellCloseTimerRef.current = window.setTimeout(() => {
      setActiveSpellWord(null);
    }, 140);
  };

  const cancelSpellClose = () => {
    if (spellCloseTimerRef.current) {
      window.clearTimeout(spellCloseTimerRef.current);
      spellCloseTimerRef.current = null;
    }
  };

  const handleEditableMouseMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (flaggedWords.length === 0) return;
    const caretRange = document.caretRangeFromPoint?.(e.clientX, e.clientY);
    if (
      !caretRange ||
      caretRange.startContainer.nodeType !== Node.TEXT_NODE ||
      !editableRef.current?.contains(caretRange.startContainer)
    ) {
      scheduleSpellClose();
      return;
    }

    const text = caretRange.startContainer.textContent || '';
    let start = caretRange.startOffset;
    let end = caretRange.startOffset;
    while (start > 0 && /[A-Za-z']/.test(text[start - 1])) start -= 1;
    while (end < text.length && /[A-Za-z']/.test(text[end])) end += 1;

    if (start === end) {
      scheduleSpellClose();
      return;
    }

    const wordRange = document.createRange();
    wordRange.setStart(caretRange.startContainer, start);
    wordRange.setEnd(caretRange.startContainer, end);
    const rect = wordRange.getBoundingClientRect();
    const hit =
      e.clientX >= rect.left - 2 &&
      e.clientX <= rect.right + 2 &&
      e.clientY >= rect.top - 2 &&
      e.clientY <= rect.bottom + 2;

    if (!hit) {
      scheduleSpellClose();
      return;
    }

    const word = text.slice(start, end);
    const match = flaggedWords.find((w) => w.word.toLowerCase() === word.toLowerCase());
    if (!match) {
      scheduleSpellClose();
      return;
    }

    cancelSpellClose();
    setActiveSpellWord((prev) =>
      prev?.word === match.word
        ? prev
        : {
            word: match.word,
            suggestions: match.suggestions,
            rect: {
              top: Math.min(window.innerHeight - 48, rect.bottom + 4),
              left: Math.min(window.innerWidth - 220, Math.max(8, rect.left)),
            },
          }
    );
  };

  const replaceFlaggedWord = (oldWord: string, replacement: string) => {
    const escaped = oldWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'g');
    const nextHtml = block.content.replace(regex, replacement);
    if (editableRef.current) {
      editableRef.current.innerHTML = nextHtml;
    }
    onChange({ content: nextHtml });
    setActiveSpellWord(null);
  };

  const placeholder = (() => {
    switch (block.type) {
      case 'h1':
        return 'Heading 1';
      case 'h2':
        return 'Heading 2';
      case 'h3':
        return 'Heading 3';
      case 'todo':
        return 'To-do';
      case 'toggle':
        return 'Toggle heading';
      case 'quote':
        return 'Quote';
      case 'callout':
        return 'Callout text…';
      case 'code':
        return 'Write code…';
      default:
        return "Type '/' for commands…";
    }
  })();

  const handleDragOver = (e: DragEvent) => {
    if (e.dataTransfer.types.includes('application/x-memoria-block')) {
      e.preventDefault();
    }
  };

  const handleDrop = (e: DragEvent) => {
    if (e.dataTransfer.types.includes('application/x-memoria-block')) {
      e.preventDefault();
      onDropBlock(index);
    }
  };

  return (
    <div
      data-block-id={block.id}
      data-block-index={index}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`memoria-block-row group relative flex items-start gap-1 px-1 py-0.5 ${
        isSelected ? 'bg-[var(--bg-active)] ring-1 ring-[var(--border-hairline)]' : ''
      }`}
    >
      {/* Left gutter controls */}
      <div className="no-print -ml-12 flex w-11 shrink-0 -translate-x-1 items-center justify-end gap-0.5 pt-1 opacity-0 transition-all duration-150 ease-out group-hover:translate-x-0 group-hover:opacity-100 focus-within:translate-x-0 focus-within:opacity-100">
        <button
          type="button"
          onClick={() => onInsertBelow('paragraph')}
          title="Add block below"
          aria-label="Add block below"
          className="memoria-hover flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
        <div ref={blockMenuRef} className="relative">
          <button
            type="button"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-memoria-block', String(index));
              onDragStartBlock(index);
            }}
            onClick={() => setMenuOpen((v) => !v)}
            title="Drag to reorder or click for options"
            aria-label="Block options"
            className="flex h-5 w-5 cursor-grab items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:cursor-grabbing"
          >
            <GripVertical className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          {menuOpen && (
            <div className="absolute left-0 z-30 mt-1 w-32 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-md">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDeleteBlock();
                }}
                className="flex h-7 w-full items-center gap-2 rounded px-2 text-xs text-red-600 hover:bg-[var(--bg-hover)]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Block content */}
      <div className="min-w-0 flex-1">
        {block.type === 'divider' && (
          <div className="py-3">
            <hr className="border-t border-[var(--border-hairline)]" />
          </div>
        )}

        {block.type === 'page_link' && (() => {
          const linkedPage = block.linkedPageId
            ? allPages.find((p) => p.id === block.linkedPageId)
            : undefined;
          const candidates = allPages.filter(
            (p) =>
              p.id !== currentPageId &&
              (!linkQuery.trim() ||
                (p.title || 'Untitled').toLowerCase().includes(linkQuery.trim().toLowerCase()))
          );
          return linkedPage ? (
            <div className="my-1 flex items-center justify-between rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2">
              <button
                type="button"
                onClick={() => onOpenLinkedPage(linkedPage.id)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium text-[var(--text-primary)] hover:underline"
              >
                <FileText className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.5} />
                <span className="truncate">{linkedPage.title.trim() || 'Untitled'}</span>
              </button>
              <button
                type="button"
                onClick={() => onChange({ linkedPageId: undefined, content: '' })}
                title="Change linked note"
                className="no-print font-ui rounded px-2 py-0.5 text-[11px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              >
                Change
              </button>
            </div>
          ) : (
            <div className="no-print font-ui my-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 shadow-sm">
              <input
                type="text"
                autoFocus
                value={linkQuery}
                onChange={(e) => setLinkQuery(e.target.value)}
                placeholder="Link an existing note or type title to create sub-page…"
                className="mb-1.5 w-full rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
              />
              <div className="max-h-40 space-y-0.5 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    const created = onCreateLinkedPage(linkQuery.trim());
                    onChange({
                      linkedPageId: created.id,
                      content: created.title || 'Untitled',
                    });
                    setLinkQuery('');
                  }}
                  className="memoria-hover flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-left text-xs font-medium text-[var(--text-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>
                    Create sub-page{linkQuery.trim() ? `: "${linkQuery.trim()}"` : ''}
                  </span>
                </button>
                {candidates.slice(0, 12).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onChange({
                        linkedPageId: p.id,
                        content: p.title.trim() || 'Untitled',
                      });
                      setLinkQuery('');
                    }}
                    className="memoria-hover flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{p.title.trim() || 'Untitled'}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })()}

        {block.type === 'image' && (
          <div className="my-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2">
            {asset ? (
              <div>
                <img
                  src={asset.dataUrl}
                  alt={block.fileName || asset.name}
                  className={`mx-auto rounded object-contain ${
                    block.wide ? 'w-full' : 'max-h-96 max-w-full'
                  }`}
                />
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <input
                    type="text"
                    value={block.fileName || ''}
                    onChange={(e) => onChange({ fileName: e.target.value })}
                    placeholder="Add a caption…"
                    className="flex-1 bg-transparent text-xs text-[var(--text-secondary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setDrawOpen(true)}
                    title="Draw on image"
                    aria-label="Draw on image"
                    className="no-print rounded p-1 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ wide: !block.wide })}
                    title={block.wide ? 'Standard width' : 'Wide width'}
                    className="no-print rounded p-1 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    {block.wide ? (
                      <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
                {drawOpen && (
                  <Suspense fallback={null}>
                    <ImageDrawModal
                      open={drawOpen}
                      imageUrl={asset.dataUrl}
                      fileName={block.fileName || asset.name}
                      onSave={onReplaceImage}
                      onClose={() => setDrawOpen(false)}
                    />
                  </Suspense>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onPickAsset('image')}
                className="flex w-full items-center justify-center gap-2 py-6 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Choose an offline image…
              </button>
            )}
          </div>
        )}

        {block.type === 'file' && (
          <div className="my-1.5">
            {asset ? (
              <div className="flex items-center justify-between rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.5} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {block.fileName || asset.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {formatBytes(block.fileSize ?? asset.size)} • {asset.mimeType}
                    </div>
                  </div>
                </div>
                <a
                  href={asset.dataUrl}
                  download={block.fileName || asset.name}
                  className="no-print inline-flex items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Download className="h-3 w-3" strokeWidth={1.5} />
                  Download
                </a>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onPickAsset('file')}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-[var(--border-hairline)] py-4 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                Choose a document to attach offline…
              </button>
            )}
          </div>
        )}

        {block.type === 'code' && (
          <div className="my-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
            <div className="no-print mb-1.5 flex items-center justify-between">
              <input
                type="text"
                value={block.language || ''}
                onChange={(e) => onChange({ language: e.target.value })}
                placeholder="plain text"
                aria-label="Code language"
                className="bg-transparent font-mono-code text-[11px] text-[var(--text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(stripHtml(block.content));
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1500);
                }}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3 w-3" strokeWidth={1.5} /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" strokeWidth={1.5} /> Copy
                  </>
                )}
              </button>
            </div>
            <div
              ref={editableRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder={placeholder}
              onFocus={onFocusBlock}
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              className={`whitespace-pre-wrap ${blockStyleClass}`}
            />
          </div>
        )}

        {block.type === 'callout' && (
          <div className="my-1.5 flex items-start gap-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5">
            <Info className="mt-1 h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.5} />
            <div
              ref={editableRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder={placeholder}
              onFocus={onFocusBlock}
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              className={`min-w-0 flex-1 ${blockStyleClass}`}
            />
          </div>
        )}

        {block.type === 'toggle' && (
          <div className="py-0.5">
            <div className="flex items-start gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ collapsed: !block.collapsed })}
                aria-expanded={!block.collapsed}
                aria-label="Toggle section"
                className="mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                {block.collapsed ? (
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
              </button>
              <div
                ref={editableRef}
                contentEditable
                suppressContentEditableWarning
                data-placeholder={placeholder}
                onFocus={onFocusBlock}
                onInput={handleInput}
                onKeyDown={handleKeyDown}
                className={`min-w-0 flex-1 font-medium ${blockStyleClass}`}
              />
            </div>
            {!block.collapsed && (
              <textarea
                value={block.details || ''}
                onChange={(e) => onChange({ details: e.target.value })}
                placeholder="Toggle details…"
                rows={2}
                className="mt-1 ml-6 w-[calc(100%-1.5rem)] resize-y rounded border border-[var(--border-hairline)] bg-transparent px-2.5 py-1.5 text-sm leading-relaxed text-[var(--text-secondary)] focus:outline-none"
              />
            )}
          </div>
        )}

        {block.type === 'todo' && (
          <div className="flex items-start gap-2.5">
            <span className="flex h-[29px] shrink-0 items-center">
              <input
                type="checkbox"
                checked={Boolean(block.checked)}
                onChange={(e) => onChange({ checked: e.target.checked })}
                className="h-4 w-4 cursor-pointer rounded"
              />
            </span>
            <div
              ref={editableRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder={placeholder}
              onFocus={onFocusBlock}
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              onMouseMove={handleEditableMouseMove}
              onMouseLeave={scheduleSpellClose}
              className={`min-w-0 flex-1 ${blockStyleClass} ${
                block.checked ? 'text-[var(--text-muted)] line-through' : ''
              }`}
            />
          </div>
        )}

        {block.type === 'bullet_list' && (
          <div className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-[29px] w-4 shrink-0 items-center justify-center text-base text-[var(--text-secondary)]"
            >
              •
            </span>
            <div
              ref={editableRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder={placeholder}
              onFocus={onFocusBlock}
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              onMouseMove={handleEditableMouseMove}
              onMouseLeave={scheduleSpellClose}
              className={`min-w-0 flex-1 ${blockStyleClass}`}
            />
          </div>
        )}

        {block.type === 'numbered_list' && (
          <div className="flex items-start gap-2">
            <span className="flex h-[29px] w-5 shrink-0 items-center justify-end text-sm text-[var(--text-secondary)]">
              {listNumber}.
            </span>
            <div
              ref={editableRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder={placeholder}
              onFocus={onFocusBlock}
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              onMouseMove={handleEditableMouseMove}
              onMouseLeave={scheduleSpellClose}
              className={`min-w-0 flex-1 ${blockStyleClass}`}
            />
          </div>
        )}

        {(block.type === 'paragraph' ||
          block.type === 'h1' ||
          block.type === 'h2' ||
          block.type === 'h3' ||
          block.type === 'quote') && (
          <div
            ref={editableRef}
            contentEditable
            suppressContentEditableWarning
            data-placeholder={placeholder}
            onFocus={onFocusBlock}
            onInput={handleInput}
            onKeyDown={handleKeyDown}
            onMouseMove={handleEditableMouseMove}
            onMouseLeave={scheduleSpellClose}
            className={blockStyleClass}
          />
        )}

        {/* Word-hover-only spell suggestion popover (Google Docs / MS Word style) */}
        {activeSpellWord && (
          <div
            ref={spellPopoverRef}
            role="dialog"
            aria-label="Word suggestions"
            style={{ top: activeSpellWord.rect.top, left: activeSpellWord.rect.left }}
            onMouseEnter={cancelSpellClose}
            onMouseLeave={scheduleSpellClose}
            className="no-print font-ui fixed z-40 flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-lg"
          >
            {activeSpellWord.suggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  replaceFlaggedWord(activeSpellWord.word, sug);
                }}
                className="memoria-hover rounded px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]"
              >
                {sug}
              </button>
            ))}
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                ignoreSpellWord(activeSpellWord.word);
                setActiveSpellWord(null);
                setSpellTick((t) => t + 1);
              }}
              className="rounded px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Ignore
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export const BlockItem = memo(
  BlockItemInner,
  (prev, next) =>
    prev.block === next.block &&
    prev.index === next.index &&
    prev.listNumber === next.listNumber &&
    prev.asset === next.asset &&
    prev.isSelected === next.isSelected &&
    prev.shouldFocus === next.shouldFocus &&
    prev.currentPageId === next.currentPageId &&
    (prev.block.type !== 'page_link' || prev.allPages === next.allPages)
);
