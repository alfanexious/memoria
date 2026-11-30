import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  FolderPlus,
  PanelLeftClose,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import type { Folder, Page, SortConfig } from '../../types/memoria.ts';
import { FolderTree } from './FolderTree.tsx';
import { SortMenu } from './SortMenu.tsx';

interface DashboardSidebarProps {
  folders: Folder[];
  activePages: Page[];
  trashedPages: Page[];
  selectedPageId: string | null;
  activeView: 'editor' | 'settings';
  sort: SortConfig;
  onSelectPage: (id: string) => void;
  onCreatePage: (folderId?: string | null) => void;
  onCreateFolder: (name: string, parentId?: string | null) => void;
  onToggleFolder: (id: string) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onMovePage: (pageId: string, folderId: string | null) => void;
  onRestorePage: (id: string) => void;
  onDeletePagePermanently: (id: string) => void;
  onSortChange: (sort: SortConfig) => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onOpenExport: () => void;
  onCollapseSidebar: () => void;
}

export function DashboardSidebar({
  folders,
  activePages,
  trashedPages,
  selectedPageId,
  activeView,
  sort,
  onSelectPage,
  onCreatePage,
  onCreateFolder,
  onToggleFolder,
  onRenameFolder,
  onDeleteFolder,
  onMovePage,
  onRestorePage,
  onDeletePagePermanently,
  onSortChange,
  onOpenSearch,
  onOpenSettings,
  onOpenExport,
  onCollapseSidebar,
}: DashboardSidebarProps) {
  const [trashOpen, setTrashOpen] = useState(false);

  const handleNewFolder = () => {
    const name = window.prompt('Folder name', 'New Folder');
    if (name && name.trim()) {
      onCreateFolder(name.trim(), null);
    }
  };

  return (
    <aside
      aria-label="Workspace sidebar"
      className="flex h-full w-64 shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-sidebar)] select-none"
    >
      {/* Workspace header */}
      <div className="flex h-11 items-center justify-between px-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[var(--border-hairline)] bg-[var(--bg-editor)] text-[11px] font-semibold text-[var(--text-primary)] font-editorial-serif">
            M
          </span>
          <span className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            Memoria
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onCreatePage(null)}
            title="New page (Alt + N)"
            aria-label="New page"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={onCollapseSidebar}
            title="Collapse sidebar (Cmd/Ctrl + \)"
            aria-label="Collapse sidebar"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Search trigger */}
      <div className="px-2 pb-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex h-7 w-full items-center justify-between rounded px-2 text-[13px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Search</span>
          </span>
          <kbd className="text-[11px] text-[var(--text-muted)]">⌘K</kbd>
        </button>
      </div>

      {/* Pages & Folders section */}
      <div className="flex items-center justify-between px-3 pt-1 pb-1">
        <span className="text-[11px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
          Workspace
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleNewFolder}
            title="New folder"
            aria-label="New folder"
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
          <SortMenu sort={sort} onChange={onSortChange} />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-1.5 pb-3">
        {activePages.length === 0 && folders.length === 0 ? (
          <div className="px-2 py-4 text-xs text-[var(--text-muted)]">
            No pages yet. Click + to create one.
          </div>
        ) : (
          <FolderTree
            folders={folders}
            pages={activePages}
            selectedPageId={activeView === 'editor' ? selectedPageId : null}
            onSelectPage={onSelectPage}
            onCreatePage={(folderId) => onCreatePage(folderId)}
            onCreateFolder={(name, parentId) => onCreateFolder(name, parentId)}
            onToggleFolder={onToggleFolder}
            onRenameFolder={onRenameFolder}
            onDeleteFolder={onDeleteFolder}
            onMovePage={onMovePage}
          />
        )}

        {/* Trash section */}
        {trashedPages.length > 0 && (
          <div className="mt-4 border-t border-[var(--border-hairline)] pt-2">
            <button
              type="button"
              onClick={() => setTrashOpen((v) => !v)}
              className="flex h-7 w-full items-center justify-between rounded px-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-1.5">
                {trashOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Trash</span>
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {trashedPages.length}
              </span>
            </button>
            {trashOpen && (
              <div className="mt-0.5 space-y-0.5 pl-3">
                {trashedPages.map((p) => (
                  <div
                    key={p.id}
                    className="group flex h-7 items-center justify-between rounded px-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  >
                    <span className="truncate">{p.title.trim() || 'Untitled'}</span>
                    <div className="hidden items-center gap-0.5 group-hover:flex">
                      <button
                        type="button"
                        onClick={() => onRestorePage(p.id)}
                        title="Restore page"
                        aria-label={`Restore ${p.title || 'Untitled'}`}
                        className="rounded p-1 hover:bg-[var(--bg-active)] hover:text-[var(--text-primary)]"
                      >
                        <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePagePermanently(p.id)}
                        title="Delete permanently"
                        aria-label={`Permanently delete ${p.title || 'Untitled'}`}
                        className="rounded p-1 hover:bg-[var(--bg-active)] hover:text-red-600"
                      >
                        <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer navigation */}
      <footer className="border-t border-[var(--border-hairline)] p-2 space-y-0.5">
        <button
          type="button"
          onClick={onOpenExport}
          className="flex h-7 w-full items-center gap-2 rounded px-2 text-[13px] text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Export / Save As</span>
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className={`flex h-7 w-full items-center gap-2 rounded px-2 text-[13px] transition ${
            activeView === 'settings'
              ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Settings className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Settings</span>
        </button>
      </footer>
    </aside>
  );
}
