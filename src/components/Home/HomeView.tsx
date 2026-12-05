import { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
  Folder as FolderIcon,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Folder, Page, SortConfig } from '../../types/memoria.ts';
import { buildFolderPath } from '../../services/backend.ts';
import { stripHtml } from '../../utils/assetHelpers.ts';
import { SortMenu } from '../Sidebar/SortMenu.tsx';

interface HomeViewProps {
  pages: Page[];
  trashedPages: Page[];
  folders: Folder[];
  sort: SortConfig;
  onOpenPage: (id: string) => void;
  onCreatePage: (folderId: string | null) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onTogglePin: (id: string) => void;
  onMoveToTrash: (id: string) => void;
  onRestorePage: (id: string) => void;
  onDeletePagePermanently: (id: string) => void;
  onMovePageToFolder: (id: string, folderId: string | null) => void;
  onImportFile: (file: File, folderId: string | null) => void;
  onSortChange: (sort: SortConfig) => void;
  onOpenSearch: () => void;
}

function formatCardTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `Today, ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  const datePart = d.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
  return `${datePart}, ${time}`;
}

function getExcerpt(page: Page): string {
  const parts: string[] = [];
  for (const b of page.blocks) {
    const clean = stripHtml(b.content).trim();
    if (clean) parts.push(clean);
    if (parts.join(' ').length > 140) break;
  }
  return parts.join(' ').slice(0, 140) || 'Empty note…';
}

export function HomeView({
  pages,
  trashedPages,
  folders,
  sort,
  onOpenPage,
  onCreatePage,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onTogglePin,
  onMoveToTrash,
  onRestorePage,
  onDeletePagePermanently,
  onMovePageToFolder,
  onImportFile,
  onSortChange,
  onOpenSearch,
}: HomeViewProps) {
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [pageMenuId, setPageMenuId] = useState<string | null>(null);
  const folderDialogRef = useRef<HTMLDialogElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const pageMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = folderDialogRef.current;
    if (!dialog) return;
    if (newFolderOpen && !dialog.open) {
      setNewFolderName('');
      dialog.showModal();
    } else if (!newFolderOpen && dialog.open) {
      dialog.close();
    }
  }, [newFolderOpen]);

  useEffect(() => {
    const dialog = folderDialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    const onClick = (e: MouseEvent) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) {
        dialog.close();
      }
    };
    dialog.addEventListener('click', onClick);
    return () => dialog.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    if (!pageMenuId) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!pageMenuRef.current?.contains(e.target as Node)) setPageMenuId(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPageMenuId(null);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pageMenuId]);

  const visibleFolders = folders
    .filter((f) => f.parentId === currentFolderId)
    .sort((a, b) => a.name.localeCompare(b.name));

  const visiblePages = showTrash
    ? trashedPages
    : currentFolderId === null
      ? pages
      : pages.filter((p) => p.folderId === currentFolderId);

  const folderNameById = new Map(folders.map((f) => [f.id, f.name]));

  const folderChain: Folder[] = [];
  let cursor = folders.find((f) => f.id === currentFolderId);
  while (cursor) {
    folderChain.unshift(cursor);
    cursor = folders.find((f) => f.id === cursor?.parentId);
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] px-6 py-6 sm:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Top bar: centered Search pill + right "+ New Note" and "+ Folder" buttons */}
        <div className="font-ui mb-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
          <div className="hidden sm:block" />
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search notes"
            className="memoria-hover flex h-9 w-full items-center justify-between gap-6 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-muted)] shadow-xs transition hover:border-[var(--text-muted)] sm:w-72"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Search…</span>
            </span>
            <kbd className="rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onCreatePage(currentFolderId)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--text-primary)] px-3.5 text-xs font-medium text-[var(--bg-canvas)] transition hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>New Note</span>
            </button>
            {!showTrash && (
              <button
                type="button"
                onClick={() => setNewFolderOpen(true)}
                className="memoria-hover inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--text-muted)]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Folder</span>
              </button>
            )}
            {!showTrash && (
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="memoria-hover inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--text-muted)]"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Import</span>
              </button>
            )}
            <input
              ref={importInputRef}
              type="file"
              accept=".md,.markdown,.txt,.html,.htm,.json,application/json,text/markdown,text/plain,text/html"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportFile(file, currentFolderId);
                e.target.value = '';
              }}
              className="hidden"
            />
          </div>
        </div>

        {/* Sub-bar: folder breadcrumbs (when active) + right Sort & Trash */}
        <div className="font-ui mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-1">
            {(showTrash || currentFolderId !== null) && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShowTrash(false);
                    setCurrentFolderId(null);
                  }}
                  className="rounded px-1.5 py-1 hover:bg-[var(--bg-hover)]"
                >
                  All Notes
                </button>
                {!showTrash &&
                  folderChain.map((f) => (
                    <span key={f.id} className="flex items-center gap-1">
                      <ChevronRight className="h-3 w-3 text-[var(--text-muted)]" />
                      <button
                        type="button"
                        onClick={() => setCurrentFolderId(f.id)}
                        className="rounded px-1.5 py-1 font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        {f.name}
                      </button>
                    </span>
                  ))}
                {showTrash && (
                  <span className="flex items-center gap-1 font-medium text-[var(--text-primary)]">
                    <ChevronRight className="h-3 w-3 text-[var(--text-muted)]" />
                    Trash
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SortMenu sort={sort} onChange={onSortChange} />
            {trashedPages.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTrash((v) => !v)}
                className={`memoria-hover inline-flex items-center gap-1.5 rounded px-2 py-1 ${
                  showTrash ? 'bg-[var(--bg-active)] text-[var(--text-primary)]' : ''
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Trash ({trashedPages.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Two-part Home grid: 1) Folders (compact pills), 2) Recent */}
        {!showTrash && visibleFolders.length > 0 && (
          <section className="mb-7">
            <h2 className="font-ui mb-2.5 text-xs font-medium text-[var(--text-muted)]">
              Folders
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {visibleFolders.map((folder) => {
                const count = pages.filter((p) => p.folderId === folder.id).length;
                return (
                  <article
                    key={folder.id}
                    onClick={() => setCurrentFolderId(folder.id)}
                    className="memoria-card group relative flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 shadow-xs transition hover:border-[var(--text-muted)]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FolderIcon
                        className="h-4 w-4 shrink-0 text-[var(--text-secondary)]"
                        strokeWidth={1.5}
                      />
                      <h3 className="font-display truncate text-lg font-normal text-[var(--text-primary)]">
                        {folder.name}
                      </h3>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="font-ui text-[11px] text-[var(--text-muted)] group-hover:hidden">
                        {count} {count === 1 ? 'note' : 'notes'}
                      </span>
                      <div
                        className="hidden items-center gap-0.5 group-hover:flex"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const next = window.prompt('Rename folder', folder.name);
                            if (next && next.trim()) onRenameFolder(folder.id, next.trim());
                          }}
                          title="Rename folder"
                          aria-label={`Rename ${folder.name}`}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <Pencil className="h-3 w-3" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFolder(folder.id)}
                          title="Delete folder"
                          aria-label={`Delete ${folder.name}`}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-red-500"
                        >
                          <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <section>
          {(visiblePages.length > 0 || (!showTrash && visibleFolders.length > 0)) && (
            <h2 className="font-ui mb-3 text-xs font-medium text-[var(--text-muted)]">
              {showTrash ? `Trash (${visiblePages.length})` : 'Recent'}
            </h2>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visiblePages.map((page) => (
              <article
                key={page.id}
                onClick={() => !showTrash && onOpenPage(page.id)}
                className={`memoria-card group relative flex min-h-[168px] flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs transition ${
                  pageMenuId === page.id ? 'z-30' : ''
                } ${
                  showTrash ? '' : 'cursor-pointer hover:border-[var(--text-muted)]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display line-clamp-2 text-[22px] leading-tight font-normal text-[var(--text-primary)]">
                      {page.title.trim() || 'Untitled'}
                    </h3>
                    {page.isPinned && !showTrash && (
                      <Pin
                        className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
                        strokeWidth={1.5}
                      />
                    )}
                  </div>
                  <p className="font-editorial mt-2 line-clamp-3 text-[14.5px] leading-snug text-[var(--text-secondary)]">
                    {getExcerpt(page)}
                  </p>
                  {!showTrash && currentFolderId === null && page.folderId && folderNameById.has(page.folderId) && (
                    <span className="font-ui mt-2.5 inline-flex items-center gap-1 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] text-[var(--text-secondary)]">
                      <FolderIcon className="h-3 w-3" strokeWidth={1.5} />
                      {folderNameById.get(page.folderId)}
                    </span>
                  )}
                </div>

                <footer className="mt-4 flex items-center justify-between">
                  <span className="font-ui text-[11px] text-[var(--text-muted)]">
                    {formatCardTimestamp(page.updatedAt)}
                  </span>
                  <div
                    className={`flex items-center gap-1 transition ${
                      pageMenuId === page.id
                        ? 'opacity-100'
                        : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                    }`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {showTrash ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onRestorePage(page.id)}
                          title="Restore note"
                          aria-label="Restore note"
                          className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePagePermanently(page.id)}
                          title="Delete permanently"
                          aria-label="Delete permanently"
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onTogglePin(page.id)}
                          title={page.isPinned ? 'Unpin' : 'Pin'}
                          aria-label={page.isPinned ? 'Unpin note' : 'Pin note'}
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                        >
                          <Pin className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveToTrash(page.id)}
                          title="Move to Trash"
                          aria-label="Move to Trash"
                          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                        <div
                          ref={pageMenuId === page.id ? pageMenuRef : undefined}
                          className="relative"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setPageMenuId((prev) => (prev === page.id ? null : page.id))
                            }
                            aria-haspopup="menu"
                            aria-expanded={pageMenuId === page.id}
                            aria-label={`More actions for ${page.title.trim() || 'Untitled'}`}
                            title="Move to folder"
                            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                          {pageMenuId === page.id && (
                            <div
                              role="menu"
                              className="font-display absolute top-full right-0 z-50 mt-1 max-h-64 w-48 overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-lg"
                            >
                              {page.folderId && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    onMovePageToFolder(page.id, null);
                                    setPageMenuId(null);
                                  }}
                                  className="memoria-hover flex h-8 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-[var(--text-primary)]"
                                >
                                  <FolderIcon className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                                  <span>Move to Main</span>
                                </button>
                              )}
                              <div className="px-2.5 py-1 text-[10.5px] text-[var(--text-muted)]">
                                Move to folder
                              </div>
                              {folders.length === 0 ? (
                                <div className="px-2.5 py-1.5 text-[11px] text-[var(--text-muted)]">
                                  No folders yet.
                                </div>
                              ) : (
                                folders.map((folder) => (
                                  <button
                                    key={folder.id}
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      onMovePageToFolder(page.id, folder.id);
                                      setPageMenuId(null);
                                    }}
                                    className={`memoria-hover flex h-8 w-full items-center gap-2 rounded px-2.5 text-left text-xs ${
                                      page.folderId === folder.id
                                        ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
                                        : 'text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    <FolderIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                                    <span className="truncate">
                                      {buildFolderPath(folder.id, folders)}
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </footer>
              </article>
            ))}
          </div>
        </section>

        {visibleFolders.length === 0 && visiblePages.length === 0 && (
          <div className="py-16 text-center text-sm text-[var(--text-muted)]">
            {showTrash
              ? 'Trash is empty.'
              : 'No notes in this view yet. Click + New Note above to create one.'}
          </div>
        )}
      </div>

      <dialog
        ref={folderDialogRef}
        closedby="any"
        aria-labelledby="new-folder-title"
        onClose={() => setNewFolderOpen(false)}
        className="font-ui m-auto w-full max-w-sm rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] shadow-xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = newFolderName.trim();
            if (!trimmed) return;
            onCreateFolder(trimmed, currentFolderId);
            setNewFolderOpen(false);
          }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 id="new-folder-title" className="font-display text-xl font-normal">
              New Folder
            </h2>
            <button
              type="button"
              onClick={() => setNewFolderOpen(false)}
              aria-label="Close"
              className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
          <input
            type="text"
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Folder name…"
            aria-label="Folder name"
            className="mb-4 w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-muted)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewFolderOpen(false)}
              className="memoria-hover rounded-lg border border-[var(--border-hairline)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!newFolderName.trim()}
              className="rounded-lg bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-canvas)] transition hover:opacity-90 disabled:opacity-40"
            >
              Create
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
