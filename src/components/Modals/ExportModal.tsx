import { useState } from 'react';
import { Code2, FileArchive, FileText, Printer, X } from 'lucide-react';
import { useDialogModal } from '../../hooks/useDialogModal.ts';
import type { Page, StoredAsset } from '../../types/memoria.ts';
import {
  downloadFile,
  pageToHtmlDocument,
  pageToMarkdown,
  pageToPlainText,
  sanitizeFileName,
} from '../../utils/exporters.ts';

interface ExportModalProps {
  open: boolean;
  page: Page | null;
  assetsById: Record<string, StoredAsset>;
  onExportFullBackup: (baseName?: string) => void;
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
  const defaultName = page
    ? page.title.trim() || 'untitled'
    : `memoria-backup-${new Date().toISOString().slice(0, 10)}`;
  const [fileName, setFileName] = useState(defaultName);
  const dialogRef = useDialogModal(open, () => setFileName(defaultName));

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
      className="m-auto w-full max-w-md rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 text-[var(--text-primary)] shadow-xl"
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
          onClick={() => dialogRef.current?.close()}
          aria-label="Close export dialog"
          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <label className="mt-4 block">
        <span className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
          File name
        </span>
        <input
          type="text"
          autoFocus
          value={fileName}
          onChange={(e) => setFileName(e.target.value)}
          placeholder={defaultName}
          aria-label="File name"
          className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--text-muted)] focus:outline-none"
        />
      </label>

      <div className="mt-3 space-y-1.5">
        {page && (
          <>
            <button
              type="button"
              onClick={() => {
                const name = sanitizeFileName(fileName, 'page', '.md');
                downloadFile(`${name}.md`, pageToMarkdown(page), 'text/markdown;charset=utf-8');
                closeAndNotify(`Saved ${name}.md`);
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
                const name = sanitizeFileName(fileName, 'page', '.html');
                downloadFile(
                  `${name}.html`,
                  pageToHtmlDocument(page, assetsById),
                  'text/html;charset=utf-8'
                );
                closeAndNotify(`Saved ${name}.html`);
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
                const name = sanitizeFileName(fileName, 'page', '.txt');
                downloadFile(`${name}.txt`, pageToPlainText(page), 'text/plain;charset=utf-8');
                closeAndNotify(`Saved ${name}.txt`);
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
                const pdfName = sanitizeFileName(fileName, 'page', '.pdf');
                const prevTitle = document.title;
                document.title = pdfName;
                window.addEventListener(
                  'afterprint',
                  () => {
                    document.title = prevTitle;
                  },
                  { once: true }
                );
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
            const fallback = `memoria-backup-${new Date().toISOString().slice(0, 10)}`;
            const name = sanitizeFileName(fileName, fallback, '.json');
            onExportFullBackup(name);
            closeAndNotify(`Saved ${name}.json`);
          }}
          className="flex w-full items-center justify-between rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-left text-xs hover:bg-[var(--bg-hover)]"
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
