import { useState, type DragEvent } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder as FolderIcon,
  FolderPlus,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Folder, Page } from '../../types/memoria.ts';

interface FolderTreeProps {
  folders: Folder[];
  pages: Page[];
  selectedPageId: string | null;
  parentId?: string | null;
  depth?: number;
  onSelectPage: (id: string) => void;
  onCreatePage: (folderId: string | null) => void;
  onCreateFolder: (name: string, parentId: string | null) => void;
  onToggleFolder: (id: string) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onMovePage: (pageId: string, folderId: string | null) => void;
}

export function FolderTree({
  folders,
  pages,
  selectedPageId,
  parentId = null,
  depth = 0,
  onSelectPage,
  onCreatePage,
  onCreateFolder,
  onToggleFolder,
  onRenameFolder,
  onDeleteFolder,
  onMovePage,
}: FolderTreeProps) {
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

  const childFolders = folders
    .filter((f) => f.parentId === parentId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const childPages = pages.filter((p) => p.folderId === parentId);

  const countPagesRecursive = (folderId: string): number => {
    const direct = pages.filter((p) => p.folderId === folderId).length;
    const sub = folders
      .filter((f) => f.parentId === folderId)
      .reduce((acc, f) => acc + countPagesRecursive(f.id), 0);
    return direct + sub;
  };

  const handlePageDragStart = (e: DragEvent, pageId: string) => {
    e.dataTransfer.setData('text/memoria-page-id', pageId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleFolderDrop = (e: DragEvent, targetFolderId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFolderId(null);
    const pageId = e.dataTransfer.getData('text/memoria-page-id');
    if (pageId) {
      onMovePage(pageId, targetFolderId);
    }
  };

  return (
    <div
      onDragOver={
        depth === 0
          ? (e) => {
              if (e.dataTransfer.types.includes('text/memoria-page-id')) {
                e.preventDefault();
              }
            }
          : undefined
      }
      onDrop={depth === 0 ? (e) => handleFolderDrop(e, null) : undefined}
    >
      {childFolders.map((folder) => {
        const count = countPagesRecursive(folder.id);
        const isEditing = editingFolderId === folder.id;
        const isDragTarget = dragOverFolderId === folder.id;

        return (
          <div key={folder.id}>
            <div
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('text/memoria-page-id')) {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverFolderId(folder.id);
                }
              }}
              onDragLeave={() => setDragOverFolderId(null)}
              onDrop={(e) => handleFolderDrop(e, folder.id)}
              style={{ paddingLeft: `${depth * 14 + 6}px` }}
              className={`group flex h-7 items-center justify-between rounded pr-1 text-[13px] transition ${
                isDragTarget
                  ? 'bg-[var(--bg-active)] ring-1 ring-[var(--text-muted)]'
                  : 'hover:bg-[var(--bg-hover)]'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onToggleFolder(folder.id)}
                  aria-label={folder.isExpanded ? 'Collapse folder' : 'Expand folder'}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-active)] hover:text-[var(--text-primary)]"
                >
                  {folder.isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                </button>
                <FolderIcon
                  className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
                  strokeWidth={1.5}
                />
                {isEditing ? (
                  <input
                    type="text"
                    value={editingName}
                    autoFocus
                    onChange={(e) => setEditingName(e.target.value)}
                    onBlur={() => {
                      onRenameFolder(folder.id, editingName);
                      setEditingFolderId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onRenameFolder(folder.id, editingName);
                        setEditingFolderId(null);
                      } else if (e.key === 'Escape') {
                        setEditingFolderId(null);
                      }
                    }}
                    className="h-5 min-w-0 flex-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-editor)] px-1 text-[13px] text-[var(--text-primary)] focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => onToggleFolder(folder.id)}
                    onDoubleClick={() => {
                      setEditingFolderId(folder.id);
                      setEditingName(folder.name);
                    }}
                    title="Double-click to rename"
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                  >
                    <span className="truncate font-medium text-[var(--text-primary)]">
                      {folder.name}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">{count}</span>
                  </button>
                )}
              </div>

              <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
                <button
                  type="button"
                  onClick={() => onCreatePage(folder.id)}
                  title="New page in folder"
                  aria-label={`New page in ${folder.name}`}
                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-active)] hover:text-[var(--text-primary)]"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const name = window.prompt('Sub-folder name', 'New Folder');
                    if (name) onCreateFolder(name, folder.id);
                  }}
                  title="New sub-folder"
                  aria-label={`New sub-folder in ${folder.name}`}
                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-active)] hover:text-[var(--text-primary)]"
                >
                  <FolderPlus className="h-3 w-3" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFolder(folder.id)}
                  title="Delete folder (keeps pages)"
                  aria-label={`Delete ${folder.name}`}
                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-active)] hover:text-red-600"
                >
                  <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {folder.isExpanded && (
              <FolderTree
                folders={folders}
                pages={pages}
                selectedPageId={selectedPageId}
                parentId={folder.id}
                depth={depth + 1}
                onSelectPage={onSelectPage}
                onCreatePage={onCreatePage}
                onCreateFolder={onCreateFolder}
                onToggleFolder={onToggleFolder}
                onRenameFolder={onRenameFolder}
                onDeleteFolder={onDeleteFolder}
                onMovePage={onMovePage}
              />
            )}
          </div>
        );
      })}

      {childPages.map((page) => {
        const isSelected = page.id === selectedPageId;
        return (
          <button
            key={page.id}
            type="button"
            draggable
            onDragStart={(e) => handlePageDragStart(e, page.id)}
            onClick={() => onSelectPage(page.id)}
            style={{ paddingLeft: `${depth * 14 + 12}px` }}
            className={`group flex h-7 w-full items-center justify-between rounded pr-2 text-left text-[13px] transition ${
              isSelected
                ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">
              {page.icon ? (
                <span className="shrink-0 text-xs leading-none">{page.icon}</span>
              ) : (
                <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
              )}
              <span className="truncate">{page.title.trim() || 'Untitled'}</span>
            </span>
            {page.isPinned && (
              <Pin className="h-3 w-3 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            )}
          </button>
        );
      })}
    </div>
  );
}
