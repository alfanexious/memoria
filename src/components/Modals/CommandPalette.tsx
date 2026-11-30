import { useEffect, useRef, useState } from 'react';
import { FileText, Plus, Search, X } from 'lucide-react';
import type { Folder, Page } from '../../types/memoria.ts';
import { stripHtml } from '../../utils/assetHelpers.ts';

interface CommandPaletteProps {
  open: boolean;
  pages: Page[];
  folders: Folder[];
  onClose: () => void;
  onSelectPage: (id: string) => void;
  onCreatePage: () => void;
}

export function CommandPalette({
  open,
  pages,
  folders,
  onClose,
  onSelectPage,
  onCreatePage,
}: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setQuery('');
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss for browsers without <dialog closedby>
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    const onClick = (e: MouseEvent) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside =
        r.top <= e.clientY &&
        e.clientY <= r.bottom &&
        r.left <= e.clientX &&
        e.clientX <= r.right;
      if (!inside) dialog.close();
    };
    dialog.addEventListener('click', onClick);
    return () => dialog.removeEventListener('click', onClick);
  }, []);

  const q = query.trim().toLowerCase();
  const folderNameById = new Map(folders.map((f) => [f.id, f.name]));

  const matches = pages.filter((p) => {
    if (!q) return true;
    if (p.title.toLowerCase().includes(q)) return true;
    return p.blocks.some((b) => stripHtml(b.content).toLowerCase().includes(q));
  });

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="cmd-palette-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="m-auto mt-20 w-full max-w-lg rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-editor)] p-0 text-[var(--text-primary)] shadow-xl"
    >
      <h1 id="cmd-palette-title" className="sr-only">
        Search Memoria
      </h1>
      <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] px-3.5 py-2.5">
        <Search className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search pages or blocks…"
          aria-label="Search pages or blocks"
          className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close search"
          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="max-h-80 overflow-y-auto p-1.5">
        <button
          type="button"
          onClick={() => {
            dialogRef.current?.close();
            onCreatePage();
          }}
          className="flex h-8 w-full items-center gap-2 rounded px-2.5 text-left text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>New page</span>
        </button>

        {matches.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
            No matching pages found.
          </div>
        ) : (
          matches.slice(0, 20).map((page) => (
            <button
              key={page.id}
              type="button"
              onClick={() => {
                onSelectPage(page.id);
                dialogRef.current?.close();
              }}
              className="flex h-9 w-full items-center justify-between rounded px-2.5 text-left text-sm hover:bg-[var(--bg-hover)]"
            >
              <span className="flex min-w-0 items-center gap-2">
                {page.icon ? (
                  <span className="text-sm">{page.icon}</span>
                ) : (
                  <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
                )}
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {page.title.trim() || 'Untitled'}
                </span>
              </span>
              {page.folderId && folderNameById.get(page.folderId) && (
                <span className="ml-2 shrink-0 text-xs text-[var(--text-muted)]">
                  {folderNameById.get(page.folderId)}
                </span>
              )}
            </button>
          ))
        )}
      </div>
    </dialog>
  );
}
