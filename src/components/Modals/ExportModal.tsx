import { useEffect, useRef } from 'react';
import { Code2, FileArchive, FileText, Printer, X } from 'lucide-react';
import type { Page, StoredAsset } from '../../types/memoria.ts';
import {
  downloadFile,
  pageToHtmlDocument,
  pageToMarkdown,
  pageToPlainText,
} from '../../utils/exporters.ts';

interface ExportModalProps {
  open: boolean;
  page: Page | null;
  assetsById: Record<string, StoredAsset>;
  onExportFullBackup: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function ExportModal({
  open,
  page,
  assetsById,
  onExportFullBackup,
  onClose,
  onToast,
}: ExportModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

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

  const slug = (page?.title.trim() || 'untitled')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const closeAndNotify = (msg?: string) => {
    dialogRef.current?.close();
    if (msg) onToast(msg);
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="export-modal-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="m-auto w-full max-w-md rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-editor)] p-5 text-[var(--text-primary)] shadow-xl"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 id="export-modal-title" className="text-base font-semibold">
            Export / Save As
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {page
              ? `Export "${page.title.trim() || 'Untitled'}" or your entire workspace.`
              : 'Save a full offline backup of your Memoria workspace.'}
          </p>
        </div>
        <button
          type="button"
          autoFocus
          onClick={() => dialogRef.current?.close()}
          aria-label="Close export dialog"
          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="mt-4 space-y-1.5">
        {page && (
          <>
            <button
              type="button"
              onClick={() => {
                downloadFile(`${slug || 'page'}.md`, pageToMarkdown(page), 'text/markdown;charset=utf-8');
                closeAndNotify('Saved Markdown (.md)');
              }}
              className="flex w-full items-center justify-between rounded-md border border-[var(--border-hairline)] px-3 py-2 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2.5 font-medium">
                <FileText className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
                Markdown (.md)
              </span>
              <span className="text-[var(--text-muted)]">Headings, lists & tasks</span>
            </button>

            <button
              type="button"
              onClick={() => {
                downloadFile(
                  `${slug || 'page'}.html`,
                  pageToHtmlDocument(page, assetsById),
                  'text/html;charset=utf-8'
                );
                closeAndNotify('Saved HTML (.html)');
              }}
              className="flex w-full items-center justify-between rounded-md border border-[var(--border-hairline)] px-3 py-2 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2.5 font-medium">
                <Code2 className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
                HTML Document (.html)
              </span>
              <span className="text-[var(--text-muted)]">Self-contained styled page</span>
            </button>

            <button
              type="button"
              onClick={() => {
                downloadFile(`${slug || 'page'}.txt`, pageToPlainText(page), 'text/plain;charset=utf-8');
                closeAndNotify('Saved Plain Text (.txt)');
              }}
              className="flex w-full items-center justify-between rounded-md border border-[var(--border-hairline)] px-3 py-2 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2.5 font-medium">
                <FileText className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
                Plain Text (.txt)
              </span>
              <span className="text-[var(--text-muted)]">Stripped clean text</span>
            </button>

            <button
              type="button"
              onClick={() => {
                dialogRef.current?.close();
                requestAnimationFrame(() => window.print());
              }}
              className="flex w-full items-center justify-between rounded-md border border-[var(--border-hairline)] px-3 py-2 text-left text-xs hover:bg-[var(--bg-hover)]"
            >
              <span className="flex items-center gap-2.5 font-medium">
                <Printer className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
                Print / Save as PDF (.pdf)
              </span>
              <span className="text-[var(--text-muted)]">Clean editorial print view</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            onExportFullBackup();
            closeAndNotify('Saved Memoria full backup (.json)');
          }}
          className="flex w-full items-center justify-between rounded-md border border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-3 py-2 text-left text-xs hover:bg-[var(--bg-hover)]"
        >
          <span className="flex items-center gap-2.5 font-medium">
            <FileArchive className="h-4 w-4 text-[var(--text-secondary)]" strokeWidth={1.5} />
            Memoria Full Backup (.json)
          </span>
          <span className="text-[var(--text-muted)]">All pages, folders & files</span>
        </button>
      </div>
    </dialog>
  );
}
