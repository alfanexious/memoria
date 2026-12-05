import { useEffect, useRef, useState } from 'react';
import { Clock, RotateCcw, Save, X } from 'lucide-react';
import type { Page, PageVersion } from '../../types/memoria.ts';
import { stripHtml } from '../../utils/assetHelpers.ts';

interface VersionHistoryModalProps {
  open: boolean;
  page: Page | null;
  versions: PageVersion[];
  onSaveSnapshot: (page: Page) => void;
  onRestoreVersion: (version: PageVersion) => void;
  onClose: () => void;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function VersionHistoryModal({
  open,
  page,
  versions,
  onSaveSnapshot,
  onRestoreVersion,
  onClose,
}: VersionHistoryModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setSelectedId(versions[0]?.id ?? null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, versions]);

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

  const selected = versions.find((v) => v.id === selectedId) ?? versions[0] ?? null;

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="history-modal-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="font-ui m-auto w-full max-w-2xl rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
          <h1 id="history-modal-title" className="text-sm font-semibold">
            Timestamped Version History
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {page && (
            <button
              type="button"
              onClick={() => onSaveSnapshot(page)}
              className="memoria-hover inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium"
            >
              <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
              Save Snapshot
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            aria-label="Close version history"
            className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="mt-4 grid min-h-[260px] grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="max-h-72 space-y-1 overflow-y-auto border-r border-[var(--border-hairline)] pr-2">
          {versions.length === 0 ? (
            <p className="py-6 text-xs text-[var(--text-muted)]">
              No saved snapshots yet. Click “Save Snapshot” to record one.
            </p>
          ) : (
            versions.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setSelectedId(v.id)}
                className={`memoria-hover w-full rounded px-2.5 py-2 text-left text-xs ${
                  selected?.id === v.id
                    ? 'bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <div>{formatTimestamp(v.savedAt)}</div>
              </button>
            ))
          )}
        </div>

        <div className="flex flex-col justify-between sm:col-span-2">
          {selected ? (
            <>
              <div className="max-h-60 overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
                <h2 className="font-display text-lg text-[var(--text-primary)]">
                  {selected.title || 'Untitled'}
                </h2>
                <div className="font-editorial mt-2 space-y-1.5 text-sm text-[var(--text-secondary)]">
                  {selected.blocks.map((b) => (
                    <p key={b.id}>{stripHtml(b.content) || '—'}</p>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onRestoreVersion(selected);
                    dialogRef.current?.close();
                  }}
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-surface)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Restore This Version
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-muted)]">
              Select a snapshot to inspect its content.
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
