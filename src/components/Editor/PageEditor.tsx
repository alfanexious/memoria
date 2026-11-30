import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import {
  Check,
  Download,
  FolderInput,
  Image as ImageIcon,
  MoreHorizontal,
  PanelLeftOpen,
  Paperclip,
  Pin,
  Redo2,
  Smile,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  AppSettings,
  Block,
  BlockType,
  Folder,
  Page,
  StoredAsset,
} from '../../types/memoria.ts';
import { stripHtml } from '../../utils/assetHelpers.ts';
import { BlockItem } from './BlockItem.tsx';
import { SelectionToolbar } from './SelectionToolbar.tsx';
import { SlashMenu } from './SlashMenu.tsx';

interface PageEditorProps {
  page: Page;
  folders: Folder[];
  assetsById: Record<string, StoredAsset>;
  settings: AppSettings;
  saveStatus: 'saved' | 'saving';
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onOpenSidebar: () => void;
  onUpdatePage: (partial: Partial<Page> | ((prev: Page) => Page)) => void;
  onTogglePin: () => void;
  onMoveToTrash: () => void;
  onSaveAsset: (file: File) => Promise<StoredAsset>;
  onOpenExport: () => void;
  onToast: (msg: string) => void;
}

const COVER_SWATCHES = [
  { label: 'None', value: '' },
  { label: 'Stone', value: 'linear-gradient(120deg, #ecebe6, #dedcd4)' },
  { label: 'Sage', value: 'linear-gradient(120deg, #e2e8e2, #cfd9cf)' },
  { label: 'Slate', value: 'linear-gradient(120deg, #e2e6eb, #cfd6df)' },
  { label: 'Sand', value: 'linear-gradient(120deg, #efe7da, #e3d6c2)' },
];

const PAGE_ICONS = ['📓', '💡', '📐', '🗂️', '🧭', '✍️', '🔖', '⚡'];

export function PageEditor({
  page,
  folders,
  assetsById,
  settings,
  saveStatus,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onOpenSidebar,
  onUpdatePage,
  onTogglePin,
  onMoveToTrash,
  onSaveAsset,
  onOpenExport,
  onToast,
}: PageEditorProps) {
  const editorBodyRef = useRef<HTMLDivElement>(null);
  const assetInputRef = useRef<HTMLInputElement>(null);
  const [pendingAssetTarget, setPendingAssetTarget] = useState<{
    blockId: string;
    kind: 'image' | 'file';
  } | null>(null);
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null);
  const [slashState, setSlashState] = useState<{
    blockId: string;
    query: string;
    position: { top: number; left: number };
  } | null>(null);
  const [dragBlockIndex, setDragBlockIndex] = useState<number | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);
  const dragAnchorIndexRef = useRef<number | null>(null);

  useEffect(() => {
    setSlashState(null);
    setOptionsOpen(false);
    setIconPickerOpen(false);
    setSelectedBlockIds([]);
  }, [page.id]);

  // Multi-block keyboard selection (2-stage Cmd/Ctrl+A), Copy, Delete
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditor = target && editorBodyRef.current?.contains(target);
      const isTitleInput = target?.tagName === 'INPUT' && target.getAttribute('aria-label') === 'Page title';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && inEditor && !isTitleInput) {
        const blockEl = target?.closest<HTMLElement>('[contenteditable="true"]');
        const sel = window.getSelection();
        const blockText = blockEl?.textContent || '';
        const selectedText = sel?.toString() || '';

        // Stage 1: if inside a non-empty block and not all text in that block is selected yet, let browser select block text.
        if (blockEl && blockText.length > 0 && selectedText.length < blockText.length && selectedBlockIds.length === 0) {
          return;
        }
        // Stage 2: select all blocks on the page.
        e.preventDefault();
        sel?.removeAllRanges();
        setSelectedBlockIds(page.blocks.map((b) => b.id));
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && inEditor) {
        e.preventDefault();
        if (e.shiftKey) {
          if (canRedo) onRedo();
        } else {
          if (canUndo) onUndo();
        }
        return;
      }

      if (selectedBlockIds.length === 0) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        const text = page.blocks
          .filter((b) => selectedBlockIds.includes(b.id))
          .map((b) => stripHtml(b.content))
          .join('\n');
        void navigator.clipboard.writeText(text);
        onToast(`Copied ${selectedBlockIds.length} blocks`);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        const remaining = page.blocks.filter((b) => !selectedBlockIds.includes(b.id));
        const nextBlocks: Block[] =
          remaining.length > 0
            ? remaining
            : [{ id: crypto.randomUUID(), type: 'paragraph', content: '' }];
        onUpdatePage({ blocks: nextBlocks });
        setSelectedBlockIds([]);
        setFocusBlockId(nextBlocks[0].id);
      } else if (e.key === 'Escape') {
        setSelectedBlockIds([]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canRedo, canUndo, onRedo, onToast, onUndo, onUpdatePage, page.blocks, selectedBlockIds]);

  // Mouse drag selection across multiple blocks
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (dragAnchorIndexRef.current === null) return;
      const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const row = el?.closest<HTMLElement>('[data-block-index]');
      if (!row) return;
      const currentIdx = Number(row.dataset.blockIndex);
      if (Number.isNaN(currentIdx) || currentIdx === dragAnchorIndexRef.current) return;

      window.getSelection()?.removeAllRanges();
      const start = Math.min(dragAnchorIndexRef.current, currentIdx);
      const end = Math.max(dragAnchorIndexRef.current, currentIdx);
      setSelectedBlockIds(page.blocks.slice(start, end + 1).map((b) => b.id));
    };

    const onMouseUp = () => {
      dragAnchorIndexRef.current = null;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [page.blocks]);

  // Build folder breadcrumb chain
  const folderChain: Folder[] = [];
  let cursor = folders.find((f) => f.id === page.folderId);
  while (cursor) {
    folderChain.unshift(cursor);
    cursor = folders.find((f) => f.id === cursor?.parentId);
  }

  const effectiveFont = page.fontStyle ?? settings.fontFamily;
  const effectiveWidth = page.fullWidth ?? settings.fullWidth;

  const fontClass =
    effectiveFont === 'serif'
      ? 'font-editorial-serif'
      : effectiveFont === 'mono'
        ? 'font-editorial-mono'
        : 'font-editorial-sans';

  const sizeClass =
    settings.fontSize === 'small'
      ? 'text-[14px]'
      : settings.fontSize === 'large'
        ? 'text-[17px]'
        : 'text-[15.5px]';

  const updateBlock = useCallback(
    (blockId: string, partial: Partial<Block>) => {
      onUpdatePage((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) => (b.id === blockId ? { ...b, ...partial } : b)),
      }));
    },
    [onUpdatePage]
  );

  const insertBlockAfter = useCallback(
    (afterIndex: number, newBlock?: Block) => {
      const created: Block = newBlock || {
        id: crypto.randomUUID(),
        type: 'paragraph',
        content: '',
      };
      onUpdatePage((prev) => {
        const next = [...prev.blocks];
        next.splice(afterIndex + 1, 0, created);
        return { ...prev, blocks: next };
      });
      setFocusBlockId(created.id);
      return created.id;
    },
    [onUpdatePage]
  );

  const deleteBlockAt = useCallback(
    (index: number) => {
      onUpdatePage((prev) => {
        if (prev.blocks.length <= 1) {
          return {
            ...prev,
            blocks: [{ id: prev.blocks[0].id, type: 'paragraph', content: '' }],
          };
        }
        const prevBlock = prev.blocks[Math.max(0, index - 1)];
        setFocusBlockId(prevBlock.id);
        return {
          ...prev,
          blocks: prev.blocks.filter((_, i) => i !== index),
        };
      });
    },
    [onUpdatePage]
  );

  const handleSelectSlashType = (type: BlockType) => {
    if (!slashState) return;
    const { blockId } = slashState;
    setSlashState(null);
    updateBlock(blockId, { type, content: '' });
    if (type === 'image' || type === 'file') {
      setPendingAssetTarget({ blockId, kind: type });
      assetInputRef.current?.click();
    } else {
      setFocusBlockId(blockId);
    }
  };

  const attachFileAsBlock = async (file: File, targetBlockId?: string) => {
    try {
      const asset = await onSaveAsset(file);
      const isImage = file.type.startsWith('image/');
      const type: BlockType = isImage ? 'image' : 'file';
      if (targetBlockId) {
        updateBlock(targetBlockId, {
          type,
          content: '',
          assetId: asset.id,
          fileName: asset.name,
          fileSize: asset.size,
          mimeType: asset.mimeType,
        });
      } else {
        insertBlockAfter(page.blocks.length - 1, {
          id: crypto.randomUUID(),
          type,
          content: '',
          assetId: asset.id,
          fileName: asset.name,
          fileSize: asset.size,
          mimeType: asset.mimeType,
        });
      }
      onToast(isImage ? 'Image saved offline' : 'Attachment saved offline');
    } catch {
      onToast('Could not read file');
    }
  };

  const handlePaste = (e: ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items || []);
    const fileItem = items.find((i) => i.kind === 'file');
    if (fileItem) {
      const file = fileItem.getAsFile();
      if (file) {
        e.preventDefault();
        void attachFileAsBlock(file);
      }
    }
  };

  const handleDrop = (e: DragEvent) => {
    if (e.dataTransfer.types.includes('application/x-memoria-block')) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      e.preventDefault();
      void attachFileAsBlock(file);
    }
  };

  const wordCount = page.blocks.reduce((sum, b) => {
    const plain = stripHtml(b.content).trim();
    return sum + (plain ? plain.split(/\s+/).length : 0);
  }, 0);

  let runningNumber = 0;

  return (
    <section
      onPaste={handlePaste}
      onDragOver={(e) => {
        if (e.dataTransfer.files?.length) e.preventDefault();
      }}
      onDrop={handleDrop}
      className="flex h-full flex-1 flex-col overflow-hidden bg-[var(--bg-editor)]"
    >
      {/* Top breadcrumb bar */}
      <header className="no-print flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4">
        <div className="flex min-w-0 items-center gap-2 text-[13px] text-[var(--text-secondary)]">
          {!settings.sidebarOpen && (
            <button
              type="button"
              onClick={onOpenSidebar}
              title="Open sidebar (Cmd/Ctrl + \)"
              aria-label="Open sidebar"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 truncate">
            <span className="text-[var(--text-muted)]">Memoria</span>
            {folderChain.map((folder) => (
              <span key={folder.id} className="flex items-center gap-1.5 truncate">
                <span className="text-[var(--text-muted)]">/</span>
                <span className="truncate">{folder.name}</span>
              </span>
            ))}
            <span className="text-[var(--text-muted)]">/</span>
            <span className="truncate font-medium text-[var(--text-primary)]">
              {page.title.trim() || 'Untitled'}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Cmd/Ctrl + Z)"
            aria-label="Undo"
            className="memoria-hover-row flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:pointer-events-none disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Cmd/Ctrl + Shift + Z)"
            aria-label="Redo"
            className="memoria-hover-row mr-1 flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:pointer-events-none disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <span className="mr-2 hidden items-center gap-1 text-xs text-[var(--text-muted)] sm:inline-flex">
            {saveStatus === 'saved' ? (
              <>
                <Check className="h-3 w-3" strokeWidth={1.5} /> Saved
              </>
            ) : (
              'Saving…'
            )}
          </span>

          <label className="hidden items-center gap-1 rounded px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] sm:inline-flex">
            <FolderInput className="h-3.5 w-3.5" strokeWidth={1.5} />
            <select
              aria-label="Move page to folder"
              value={page.folderId ?? ''}
              onChange={(e) => onUpdatePage({ folderId: e.target.value || null })}
              className="bg-transparent text-xs text-[var(--text-secondary)] focus:outline-none"
            >
              <option value="">Workspace root</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={onTogglePin}
            aria-pressed={page.isPinned}
            title={page.isPinned ? 'Unpin page' : 'Pin page'}
            className={`flex h-7 items-center gap-1 rounded px-2 text-xs transition ${
              page.isPinned
                ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <Pin className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => {
              setPendingAssetTarget(null);
              assetInputRef.current?.click();
            }}
            title="Attach image or document"
            aria-label="Attach image or document"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Paperclip className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              aria-label="Page options"
              className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
            </button>
            {optionsOpen && (
              <div className="absolute right-0 z-30 mt-1 w-56 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-editor)] p-2 shadow-md">
                <div className="mb-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                  Page Typography
                </div>
                <div className="mb-2 grid grid-cols-3 gap-1">
                  {(['serif', 'sans', 'mono'] as const).map((font) => (
                    <button
                      key={font}
                      type="button"
                      onClick={() => onUpdatePage({ fontStyle: font })}
                      className={`rounded border py-1 text-xs capitalize ${
                        effectiveFont === font
                          ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium'
                          : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {font}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onUpdatePage({ fullWidth: !effectiveWidth })}
                  className="flex h-7 w-full items-center justify-between rounded px-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <span>Full width</span>
                  {effectiveWidth && <Check className="h-3.5 w-3.5" strokeWidth={1.5} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false);
                    onOpenExport();
                  }}
                  className="flex h-7 w-full items-center gap-2 rounded px-2 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Export page…</span>
                </button>
                <div className="my-1 border-t border-[var(--border-hairline)]" />
                <button
                  type="button"
                  onClick={() => {
                    setOptionsOpen(false);
                    onMoveToTrash();
                    onToast('Moved page to Trash');
                  }}
                  className="flex h-7 w-full items-center gap-2 rounded px-2 text-xs text-red-600 hover:bg-[var(--bg-hover)]"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Move to Trash</span>
                </button>
                <div className="mt-2 border-t border-[var(--border-hairline)] pt-1.5 text-[11px] text-[var(--text-muted)]">
                  {wordCount} words • {page.blocks.length} blocks
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Scrollable Document Canvas */}
      <div className="flex-1 overflow-y-auto">
        {page.coverColor && (
          <div
            style={{ background: page.coverColor }}
            className="group relative h-28 w-full border-b border-[var(--border-hairline)]"
          >
            <div className="no-print absolute right-4 bottom-2 hidden gap-1 group-hover:flex">
              {COVER_SWATCHES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => onUpdatePage({ coverColor: s.value || undefined })}
                  className="rounded border border-[var(--border-hairline)] bg-[var(--bg-editor)] px-2 py-0.5 text-[11px] text-[var(--text-primary)]"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          ref={editorBodyRef}
          className={`print-page mx-auto w-full px-8 pt-10 pb-28 sm:px-16 ${
            effectiveWidth ? 'max-w-5xl' : 'max-w-[740px]'
          } ${fontClass} ${sizeClass}`}
        >
          {/* Subtle hover controls above page title */}
          <div className="no-print group mb-2 flex items-center gap-2 text-xs text-[var(--text-muted)]">
            {page.icon && (
              <button
                type="button"
                onClick={() => setIconPickerOpen((v) => !v)}
                className="text-3xl leading-none transition hover:opacity-80"
                title="Change icon"
              >
                {page.icon}
              </button>
            )}
            <div className="flex items-center gap-2 opacity-60 transition group-hover:opacity-100">
              {!page.icon && (
                <button
                  type="button"
                  onClick={() => setIconPickerOpen((v) => !v)}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <Smile className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Add icon
                </button>
              )}
              {!page.coverColor && (
                <button
                  type="button"
                  onClick={() => onUpdatePage({ coverColor: COVER_SWATCHES[1].value })}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Add cover
                </button>
              )}
            </div>
          </div>

          {iconPickerOpen && (
            <div className="no-print mb-3 flex flex-wrap items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-sidebar)] p-1.5 w-fit">
              {PAGE_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => {
                    onUpdatePage({ icon });
                    setIconPickerOpen(false);
                  }}
                  className="rounded p-1 text-base hover:bg-[var(--bg-hover)]"
                >
                  {icon}
                </button>
              ))}
              {page.icon && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePage({ icon: undefined });
                    setIconPickerOpen(false);
                  }}
                  className="px-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Remove
                </button>
              )}
            </div>
          )}

          {/* Page Title */}
          <input
            type="text"
            value={page.title}
            onChange={(e) => onUpdatePage({ title: e.target.value })}
            placeholder="Untitled"
            aria-label="Page title"
            className="mb-5 w-full bg-transparent text-3xl font-bold tracking-tight text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:text-4xl"
          />

          {/* Blocks */}
          <div
            className="space-y-0.5"
            onMouseDown={(e) => {
              if (selectedBlockIds.length > 0) setSelectedBlockIds([]);
              const row = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-block-index]');
              if (row && e.button === 0) {
                dragAnchorIndexRef.current = Number(row.dataset.blockIndex);
              }
            }}
          >
            {page.blocks.map((block, index) => {
              if (block.type === 'numbered_list') {
                runningNumber += 1;
              } else {
                runningNumber = 0;
              }
              return (
                <BlockItem
                  key={block.id}
                  block={block}
                  index={index}
                  listNumber={runningNumber}
                  asset={block.assetId ? assetsById[block.assetId] : undefined}
                  isSelected={selectedBlockIds.includes(block.id)}
                  shouldFocus={focusBlockId === block.id}
                  onFocused={() => setFocusBlockId(null)}
                  onChange={(partial) => updateBlock(block.id, partial)}
                  onConvertType={(type, clear, nextContent) => {
                    updateBlock(block.id, {
                      type,
                      ...(clear ? { content: '' } : {}),
                      ...(nextContent !== undefined ? { content: nextContent } : {}),
                    });
                    if (type === 'divider') {
                      insertBlockAfter(index);
                    } else {
                      setFocusBlockId(block.id);
                    }
                  }}
                  onInsertBelow={(nextType) =>
                    insertBlockAfter(index, {
                      id: crypto.randomUUID(),
                      type: nextType ?? 'paragraph',
                      content: '',
                      ...(nextType === 'todo' ? { checked: false } : {}),
                    })
                  }
                  onDeleteBlock={() => deleteBlockAt(index)}
                  onFocusPrev={() => {
                    if (index > 0) setFocusBlockId(page.blocks[index - 1].id);
                  }}
                  onFocusNext={() => {
                    if (index < page.blocks.length - 1) {
                      setFocusBlockId(page.blocks[index + 1].id);
                    }
                  }}
                  onOpenSlash={(rect, query) =>
                    setSlashState({
                      blockId: block.id,
                      query,
                      position: {
                        top: Math.min(window.innerHeight - 300, rect.bottom + 6),
                        left: Math.min(window.innerWidth - 270, rect.left),
                      },
                    })
                  }
                  onCloseSlash={() => {
                    if (slashState?.blockId === block.id) setSlashState(null);
                  }}
                  onDragStartBlock={(idx) => setDragBlockIndex(idx)}
                  onDropBlock={(targetIdx) => {
                    if (dragBlockIndex === null || dragBlockIndex === targetIdx) return;
                    onUpdatePage((prev) => {
                      const next = [...prev.blocks];
                      const [moved] = next.splice(dragBlockIndex, 1);
                      next.splice(targetIdx, 0, moved);
                      return { ...prev, blocks: next };
                    });
                    setDragBlockIndex(null);
                  }}
                  onPickAsset={(kind) => {
                    setPendingAssetTarget({ blockId: block.id, kind });
                    assetInputRef.current?.click();
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      <SelectionToolbar containerRef={editorBodyRef} />

      {slashState && (
        <SlashMenu
          query={slashState.query}
          position={slashState.position}
          onSelect={handleSelectSlashType}
          onClose={() => setSlashState(null)}
        />
      )}

      <input
        ref={assetInputRef}
        type="file"
        accept={pendingAssetTarget?.kind === 'image' ? 'image/*' : '*/*'}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void attachFileAsBlock(file, pendingAssetTarget?.blockId);
            e.target.value = '';
            setPendingAssetTarget(null);
          }
        }}
        className="hidden"
      />
    </section>
  );
}
