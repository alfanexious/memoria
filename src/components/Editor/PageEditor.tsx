import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from 'react';
import { PanelLeftOpen, PanelRightOpen } from 'lucide-react';
import type {
  AppSettings,
  Block,
  BlockType,
  Folder,
  Page,
  StoredAsset,
  TextAlign,
} from '../../types/memoria.ts';
import { stripHtml } from '../../utils/assetHelpers.ts';
import { BlockItem } from './BlockItem.tsx';
import { DocumentOutlinePanel } from './DocumentOutlinePanel.tsx';
import { SelectionToolbar } from './SelectionToolbar.tsx';
import { SlashMenu } from './SlashMenu.tsx';
import { VerticalToolbar } from './VerticalToolbar.tsx';

interface PageEditorProps {
  page: Page;
  allPages: Page[];
  folders: Folder[];
  assetsById: Record<string, StoredAsset>;
  systemFonts: string[];
  settings: AppSettings;
  headerVisible: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onUpdatePage: (
    updater: Partial<Page> | ((prev: Page) => Page),
    options?: { forceSnapshot?: boolean }
  ) => void;
  onOpenLinkedPage: (id: string) => void;
  onCreateLinkedPage: (title: string) => Page;
  onToggleLeftOutline: () => void;
  onToggleRightToolbar: () => void;
  onSaveAsset: (file: File) => Promise<StoredAsset>;
  onOpenHistory: () => void;
  onToast: (msg: string) => void;
}

export function PageEditor({
  page,
  allPages,
  folders,
  assetsById,
  systemFonts,
  settings,
  headerVisible,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onUpdatePage,
  onOpenLinkedPage,
  onCreateLinkedPage,
  onToggleLeftOutline,
  onToggleRightToolbar,
  onSaveAsset,
  onOpenHistory,
  onToast,
}: PageEditorProps) {
  const editorBodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const assetInputRef = useRef<HTMLInputElement>(null);

  const [pendingAssetTarget, setPendingAssetTarget] = useState<{
    blockId: string;
    kind: 'image' | 'file';
  } | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(
    page.blocks[0]?.id ?? null
  );
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null);
  const focusAtRef = useRef<'start' | 'end'>('end');
  const [slashState, setSlashState] = useState<{
    blockId: string;
    query: string;
    position: { top: number; left: number };
  } | null>(null);
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);
  const dragBlockIndexRef = useRef<number | null>(null);
  const blocksRef = useRef(page.blocks);
  blocksRef.current = page.blocks;
  const dragAnchorIndexRef = useRef<number | null>(null);

  useEffect(() => {
    setSlashState(null);
    setSelectedBlockIds([]);
    setActiveBlockId(page.blocks[0]?.id ?? null);
  }, [page.id]);

  // Auto-size multi-line page title when title or page changes
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [page.id, page.title, settings.pageWidth]);

  // Unified document-level Cmd/Ctrl+A, Cmd/Ctrl+Z, Copy, Delete
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditor = target && editorBodyRef.current?.contains(target);
      const isTitleInput =
        (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') &&
        target.getAttribute('aria-label') === 'Page title';

      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'a' &&
        inEditor &&
        !isTitleInput
      ) {
        const blockEl = target?.closest<HTMLElement>('[contenteditable="true"]');
        const sel = window.getSelection();
        const blockText = blockEl?.textContent || '';
        const selectedText = sel?.toString() || '';

        if (
          blockEl &&
          blockText.length > 0 &&
          selectedText.length < blockText.length &&
          selectedBlockIds.length === 0
        ) {
          return;
        }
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
        const remaining = page.blocks.filter(
          (b) => !selectedBlockIds.includes(b.id)
        );
        const nextBlocks: Block[] =
          remaining.length > 0
            ? remaining
            : [{ id: crypto.randomUUID(), type: 'paragraph', content: '' }];
        onUpdatePage({ blocks: nextBlocks }, { forceSnapshot: true });
        setSelectedBlockIds([]);
        setFocusBlockId(nextBlocks[0].id);
      } else if (e.key === 'Escape') {
        setSelectedBlockIds([]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canRedo,
    canUndo,
    onRedo,
    onToast,
    onUndo,
    onUpdatePage,
    page.blocks,
    selectedBlockIds,
  ]);

  // Mouse drag-across-blocks selection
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

  const updateBlock = useCallback(
    (blockId: string, partial: Partial<Block>, forceSnapshot = false) => {
      onUpdatePage(
        (prev) => ({
          ...prev,
          blocks: prev.blocks.map((b) =>
            b.id === blockId ? { ...b, ...partial } : b
          ),
        }),
        { forceSnapshot }
      );
    },
    [onUpdatePage]
  );

  const insertBlockAfter = useCallback(
    (afterIndex: number, newBlock?: Block, focusAt: 'start' | 'end' = 'start') => {
      const created: Block = newBlock || {
        id: crypto.randomUUID(),
        type: 'paragraph',
        content: '',
      };
      onUpdatePage(
        (prev) => {
          const next = [...prev.blocks];
          next.splice(afterIndex + 1, 0, created);
          return { ...prev, blocks: next };
        },
        { forceSnapshot: true }
      );
      setActiveBlockId(created.id);
      focusAtRef.current = focusAt;
      setFocusBlockId(created.id);
      return created.id;
    },
    [onUpdatePage]
  );

  const insertBlockAbove = useCallback(
    (beforeIndex: number) => {
      const created: Block = {
        id: crypto.randomUUID(),
        type: 'paragraph',
        content: '',
      };
      onUpdatePage(
        (prev) => {
          const next = [...prev.blocks];
          next.splice(beforeIndex, 0, created);
          return { ...prev, blocks: next };
        },
        { forceSnapshot: true }
      );
    },
    [onUpdatePage]
  );

  const deleteBlockAt = useCallback(
    (index: number) => {
      onUpdatePage(
        (prev) => {
          if (prev.blocks.length <= 1) {
            return {
              ...prev,
              blocks: [{ id: prev.blocks[0].id, type: 'paragraph', content: '' }],
            };
          }
          const prevBlock = prev.blocks[Math.max(0, index - 1)];
          setActiveBlockId(prevBlock.id);
          setFocusBlockId(prevBlock.id);
          return {
            ...prev,
            blocks: prev.blocks.filter((_, i) => i !== index),
          };
        },
        { forceSnapshot: true }
      );
    },
    [onUpdatePage]
  );

  const handleSelectSlashType = (type: BlockType) => {
    if (!slashState) return;
    const { blockId } = slashState;
    setSlashState(null);
    updateBlock(blockId, { type, content: '' }, true);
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
        updateBlock(
          targetBlockId,
          {
            type,
            content: '',
            assetId: asset.id,
            fileName: asset.name,
            fileSize: asset.size,
            mimeType: asset.mimeType,
          },
          true
        );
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

  const activeBlock =
    page.blocks.find((b) => b.id === activeBlockId) ?? page.blocks[0] ?? null;
  const activeFont = page.fontFamily || settings.defaultFont || 'Cormorant Garamond';

  const wordCount = useMemo(
    () =>
      page.blocks.reduce((sum, b) => {
        const plain = stripHtml(b.content).trim();
        return sum + (plain ? plain.split(/\s+/).length : 0);
      }, 0),
    [page.blocks]
  );

  let runningNumber = 0;

  return (
    <div
      onPaste={handlePaste}
      onDragOver={(e) => {
        if (e.dataTransfer.files?.length) e.preventDefault();
      }}
      onDrop={handleDrop}
      className="print-editor-wrap relative flex h-full flex-1 items-stretch justify-center overflow-hidden bg-[var(--bg-canvas)] px-4 pb-0"
    >
      {/* Left Floating Document Tab (Outline) */}
      {settings.leftOutlineOpen ? (
        <DocumentOutlinePanel
          title={page.title}
          blocks={page.blocks}
          folderId={page.folderId}
          folders={folders}
          wordCount={wordCount}
          onJumpToBlock={(blockId) => {
            const el = editorBodyRef.current?.querySelector<HTMLElement>(
              `[data-block-id="${blockId}"]`
            );
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setFocusBlockId(blockId);
          }}
          onChangeFolder={(folderId) => onUpdatePage({ folderId }, { forceSnapshot: true })}
          onClose={onToggleLeftOutline}
        />
      ) : (
        <button
          type="button"
          onClick={onToggleLeftOutline}
          title="Show Document Tab (Cmd/Ctrl + [)"
          aria-label="Show document outline"
          className="no-print memoria-hover fixed top-1/2 left-4 z-20 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] lg:flex"
        >
          <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
        </button>
      )}

      {/* Center Page Canvas */}
      <main
        ref={editorBodyRef}
        style={{
          fontFamily: `"${activeFont}", Georgia, serif`,
          ...(page.fontFamily
            ? ({ '--font-display': `"${page.fontFamily}", Georgia, serif` } as Record<string, string>)
            : {}),
        }}
        className={`print-page mx-auto flex h-full w-full flex-col overflow-y-auto bg-[var(--bg-canvas)] px-10 pb-28 transition-[padding] duration-200 sm:px-14 ${
          headerVisible ? 'pt-14' : 'pt-6'
        } ${
          settings.pageWidth === 'full'
            ? 'max-w-none'
            : settings.pageWidth === 'bigger'
              ? 'max-w-[1000px]'
              : 'max-w-[760px]'
        }`}
      >
        <div className="print-sheet">
          <div className="print-margin-top hidden" aria-hidden="true">
            <div className="print-margin-row">
              <div className="print-margin-cell">
                <div className="print-margin-spacer">&nbsp;</div>
              </div>
            </div>
          </div>
          <div className="print-title-group hidden">
            <div className="print-title-row">
              <div className="print-sheet-cell">
                <h1 className="print-title font-display mb-5 text-3xl leading-tight font-normal tracking-tight text-[var(--text-primary)]">
                  {page.title.trim() || 'Untitled'}
                </h1>
              </div>
            </div>
          </div>
          <textarea
            ref={titleRef}
            rows={1}
            value={page.title}
            onChange={(e) => onUpdatePage({ title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (page.blocks.length > 0) {
                  setFocusBlockId(page.blocks[0].id);
                } else {
                  const id = crypto.randomUUID();
                  onUpdatePage(
                    { blocks: [{ id, type: 'paragraph', content: '' }] },
                    { forceSnapshot: true }
                  );
                  setFocusBlockId(id);
                }
              }
            }}
            placeholder="Untitled"
            aria-label="Page title"
            className="no-print font-display mb-6 w-full shrink-0 resize-none overflow-hidden bg-transparent text-3xl leading-tight font-normal tracking-tight text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:text-4xl"
          />

          <div
            className="print-sheet-body space-y-0.5"
            onMouseDown={(e) => {
              if (selectedBlockIds.length > 0) setSelectedBlockIds([]);
              const row = (e.target as HTMLElement | null)?.closest<HTMLElement>(
                '[data-block-index]'
              );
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
                        shouldFocus={focusBlockId === block.id ? focusAtRef.current : null}
                        onFocusBlock={() => setActiveBlockId(block.id)}
                        onFocused={() => {
                          focusAtRef.current = 'end';
                          setFocusBlockId(null);
                        }}
                        onChange={(partial) => updateBlock(block.id, partial)}
                        onConvertType={(type, clear, nextContent) => {
                          updateBlock(
                            block.id,
                            {
                              type,
                              ...(clear ? { content: '' } : {}),
                              ...(nextContent !== undefined ? { content: nextContent } : {}),
                            },
                            true
                          );
                          if (type === 'divider') {
                            insertBlockAfter(index);
                          } else {
                            setFocusBlockId(block.id);
                          }
                        }}
                        onInsertBelow={(nextType, nextContent = '') =>
                          insertBlockAfter(
                            index,
                            {
                              id: crypto.randomUUID(),
                              type: nextType ?? 'paragraph',
                              content: nextContent,
                              ...(nextType === 'todo' ? { checked: false } : {}),
                            },
                            'start'
                          )
                        }
                        onInsertAbove={() => insertBlockAbove(index)}
                        onDeleteBlock={() => deleteBlockAt(index)}
                        onFocusPrev={() => {
                          const blocks = blocksRef.current;
                          if (index > 0 && blocks[index - 1]) setFocusBlockId(blocks[index - 1].id);
                        }}
                        onFocusNext={() => {
                          const blocks = blocksRef.current;
                          if (index < blocks.length - 1 && blocks[index + 1]) {
                            setFocusBlockId(blocks[index + 1].id);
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
                        onCloseSlash={() =>
                          setSlashState((prev) => (prev?.blockId === block.id ? null : prev))
                        }
                        onDragStartBlock={(idx) => {
                          dragBlockIndexRef.current = idx;
                        }}
                        onDropBlock={(targetIdx) => {
                          const fromIdx = dragBlockIndexRef.current;
                          if (fromIdx === null || fromIdx === targetIdx) return;
                          onUpdatePage(
                            (prev) => {
                              const next = [...prev.blocks];
                              const [moved] = next.splice(fromIdx, 1);
                              next.splice(targetIdx, 0, moved);
                              return { ...prev, blocks: next };
                            },
                            { forceSnapshot: true }
                          );
                          dragBlockIndexRef.current = null;
                        }}
                        onPickAsset={(kind) => {
                          setPendingAssetTarget({ blockId: block.id, kind });
                          assetInputRef.current?.click();
                        }}
                        onReplaceImage={(file) => void attachFileAsBlock(file, block.id)}
                        currentPageId={page.id}
                        allPages={allPages}
                        onOpenLinkedPage={onOpenLinkedPage}
                        onCreateLinkedPage={onCreateLinkedPage}
                      />
                    );
                  })}
          </div>
          <div className="print-margin-bottom hidden" aria-hidden="true">
            <div className="print-margin-row">
              <div className="print-margin-cell">
                <div className="print-margin-spacer">&nbsp;</div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Right Floating MS Word-style Vertical Toolbar */}
      {settings.rightToolbarOpen ? (
        <VerticalToolbar
          activeBlock={activeBlock}
          currentFont={activeFont}
          systemFonts={systemFonts}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={onUndo}
          onRedo={onRedo}
          onSetBlockType={(type) => {
            if (!activeBlock) return;
            updateBlock(activeBlock.id, { type }, true);
            setFocusBlockId(activeBlock.id);
          }}
          onSetAlign={(align: TextAlign) => {
            if (!activeBlock) return;
            updateBlock(activeBlock.id, { align }, true);
          }}
          onSelectFont={(fontFamily) =>
            onUpdatePage({ fontFamily }, { forceSnapshot: true })
          }
          onInsertMedia={(kind) => {
            const targetId =
              activeBlock?.id ??
              insertBlockAfter(page.blocks.length - 1, {
                id: crypto.randomUUID(),
                type: kind,
                content: '',
              });
            setPendingAssetTarget({ blockId: targetId, kind });
            assetInputRef.current?.click();
          }}
          onOpenHistory={onOpenHistory}
          onClose={onToggleRightToolbar}
        />
      ) : (
        <button
          type="button"
          onClick={onToggleRightToolbar}
          title="Show Toolbar (Cmd/Ctrl + ])"
          aria-label="Show formatting toolbar"
          className="no-print memoria-hover fixed top-1/2 right-4 z-20 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] lg:flex"
        >
          <PanelRightOpen className="h-4 w-4" strokeWidth={1.5} />
        </button>
      )}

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
    </div>
  );
}
