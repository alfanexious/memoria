import { useState } from 'react';
import {
  ChevronRight,
  Folder as FolderIcon,
  FolderPlus,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Folder, Page, SortConfig } from '../../types/memoria.ts';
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
  onSortChange,
  onOpenSearch,
}: HomeViewProps) {
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [showTrash, setShowTrash] = useState(false);

  const visibleFolders = folders
    .filter((f) => f.parentId === currentFolderId)
    .sort((a, b) => a.name.localeCompare(b.name));

  const visiblePages = showTrash
    ? trashedPages
    : pages.filter((p) => p.folderId === currentFolderId);

  const folderChain: Folder[] = [];
  let cursor = folders.find((f) => f.id === currentFolderId);
  while (cursor) {
    folderChain.unshift(cursor);
    cursor = folders.find((f) => f.id === cursor?.parentId);
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] px-6 py-6 sm:px-10">
      <div className="mx-auto max-w-5xl">
        {/* Wide "+" creation bar matching homescreen reference */}
        <div className="mx-auto mb-6 flex max-w-md items-center gap-2">
          <button
            type="button"
            onClick={() => onCreatePage(currentFolderId)}
            aria-label="Create new note"
            title="New note (Cmd/Ctrl + T)"
            className="memoria-hover flex h-10 flex-1 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] shadow-xs transition hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <Plus className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Subtle utility bar: folder breadcrumbs, + Folder, Search, Sort, Trash */}
        <div className="font-ui mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setShowTrash(false);
                setCurrentFolderId(null);
              }}
              className={`rounded px-1.5 py-1 hover:bg-[var(--bg-hover)] ${
                !showTrash && currentFolderId === null
                  ? 'font-medium text-[var(--text-primary)]'
                  : ''
              }`}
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
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenSearch}
              className="memoria-hover inline-flex items-center gap-1.5 rounded px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Search</span>
            </button>
            {!showTrash && (
              <button
                type="button"
                onClick={() => {
                  const name = window.prompt('Folder name', 'New Folder');
                  if (name && name.trim()) {
                    onCreateFolder(name.trim(), currentFolderId);
                  }
                }}
                className="memoria-hover inline-flex items-center gap-1.5 rounded px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Folder</span>
              </button>
            )}
            <SortMenu sort={sort} onChange={onSortChange} />
            {trashedPages.length > 0 && (
              <button
                type="button"
                onClick={() => setShowTrash((v) => !v)}
                className={`memoria-hover inline-flex items-center gap-1 rounded px-2 py-1 ${
                  showTrash ? 'bg-[var(--bg-active)] text-[var(--text-primary)]' : ''
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Trash ({trashedPages.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Two-part Home grid: 1) Folder, 2) Recent */}
        {!showTrash && visibleFolders.length > 0 && (
          <section className="mb-8">
            <h2 className="font-ui mb-3 text-xs font-medium text-[var(--text-muted)]">
              Folder ({visibleFolders.length})
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {visibleFolders.map((folder) => {
                const count = pages.filter((p) => p.folderId === folder.id).length;
                return (
                  <article
                    key={folder.id}
                    onClick={() => setCurrentFolderId(folder.id)}
                    className="memoria-card group relative flex min-h-[168px] cursor-pointer flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xs transition hover:border-[var(--text-muted)]"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <FolderIcon
                          className="h-4 w-4 text-[var(--text-secondary)]"
                          strokeWidth={1.5}
                        />
                        <div
                          className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100"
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
                      <h3 className="font-display text-2xl leading-tight font-normal text-[var(--text-primary)]">
                        {folder.name}
                      </h3>
                    </div>
                    <div className="font-ui text-[11px] text-[var(--text-muted)]">
                      {count} {count === 1 ? 'note' : 'notes'}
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
                </div>

                <footer className="mt-4 flex items-center justify-between">
                  <span className="font-ui text-[11px] text-[var(--text-muted)]">
                    {formatCardTimestamp(page.updatedAt)}
                  </span>
                  <div
                    className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100"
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
              : 'No notes in this view yet. Click + above to create one.'}
          </div>
        )}
      </div>
    </div>
  );
}
