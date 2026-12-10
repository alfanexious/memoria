import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Download, Trash2, Upload, X } from 'lucide-react';
import { getWorkspaceStats } from '../../db/memoriaDb.ts';
import { useDialogModal } from '../../hooks/useDialogModal.ts';
import type { AppSettings, PageWidth, ThemeMode, ThemeStyle } from '../../types/memoria.ts';
import { formatBytes } from '../../utils/assetHelpers.ts';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  systemFonts: string[];
  trashedCount: number;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => void;
  onEmptyTrash: () => void;
  onClose: () => void;
}

export function SettingsView({
  open,
  settings,
  systemFonts,
  trashedCount,
  onUpdateSettings,
  onExportBackup,
  onRestoreBackup,
  onEmptyTrash,
  onClose,
}: SettingsModalProps) {
  const dialogRef = useDialogModal(open);
  const fileRef = useRef<HTMLInputElement>(null);
  const [stats, setStats] = useState<{
    pageCount: number;
    assetCount: number;
    estimatedBytes: number;
  } | null>(null);
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [pendingRestoreFile, setPendingRestoreFile] = useState<File | null>(null);

  useEffect(() => {
    if (open) {
      void getWorkspaceStats().then(setStats);
    }
  }, [open, trashedCount]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPendingRestoreFile(file);
      e.target.value = '';
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="settings-modal-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="font-ui m-auto max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-[var(--text-primary)] shadow-xl"
    >
      <div className="flex items-start justify-between border-b border-[var(--border-hairline)] pb-4">
        <div>
          <h1 id="settings-modal-title" className="font-display text-2xl font-normal">
            Memoria Settings
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Typography, theme, offline storage, and keyboard shortcuts.
          </p>
        </div>
        <button
          type="button"
          autoFocus
          onClick={() => dialogRef.current?.close()}
          aria-label="Close settings"
          className="rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      <div className="mt-5 space-y-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-medium">Theme</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Light or dark editorial canvas.
            </div>
          </div>
          <div className="flex gap-1.5">
            {(['light', 'dark'] as ThemeMode[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onUpdateSettings({ theme: t })}
                className={`rounded border px-3 py-1.5 text-xs capitalize ${settings.theme === t
                    ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-medium">Theme Style</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Default editorial palette, or Dune with the Dune Rise display font.
            </div>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                { id: 'default', label: 'Default' },
                { id: 'dune', label: 'Dune' },
              ] as { id: ThemeStyle; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ themeStyle: opt.id })}
                className={`rounded border px-3 py-1.5 text-xs ${
                  settings.themeStyle === opt.id
                    ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-medium">Page Width</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Reading column width inside note tabs.
            </div>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                { id: 'normal', label: 'Normal' },
                { id: 'bigger', label: 'Bigger' },
                { id: 'full', label: 'Full' },
              ] as { id: PageWidth; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ pageWidth: opt.id })}
                className={`rounded border px-3 py-1.5 text-xs ${settings.pageWidth === opt.id
                    ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-medium">Autohide Header Bar</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Hide top tab bar while writing and reveal on top-edge hover.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autohideHeader}
            onClick={() => onUpdateSettings({ autohideHeader: !settings.autohideHeader })}
            className={`rounded border px-3 py-1.5 text-xs ${
              settings.autohideHeader
                ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium'
                : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
            }`}
          >
            {settings.autohideHeader ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="text-sm font-medium">Default Editor Font</div>
            <div className="text-xs text-[var(--text-secondary)]">
              Cormorant Garamond default, or any installed OS font.
            </div>
          </div>
          <select
            aria-label="Default editor font"
            value={settings.defaultFont}
            onChange={(e) => onUpdateSettings({ defaultFont: e.target.value })}
            className="max-w-56 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
          >
            {systemFonts.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4">
          <div className="text-sm font-medium">Offline Storage & Backups</div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            {stats
              ? `${formatBytes(stats.estimatedBytes)} used • ${stats.pageCount} Pages • ${stats.assetCount} Attachments`
              : 'Calculating…'}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="memoria-hover inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
              Export Backup (.json)
            </button>
            {pendingRestoreFile ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onRestoreBackup(pendingRestoreFile);
                    setPendingRestoreFile(null);
                  }}
                  className="rounded bg-amber-600 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Overwrite Workspace with “{pendingRestoreFile.name}”?
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRestoreFile(null)}
                  className="memoria-hover rounded border border-[var(--border-hairline)] px-2.5 py-1.5 text-xs"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="memoria-hover inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                Restore Backup
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            {trashedCount > 0 &&
              (confirmTrash ? (
                <button
                  type="button"
                  onClick={() => {
                    onEmptyTrash();
                    setConfirmTrash(false);
                  }}
                  className="rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Confirm Empty ({trashedCount})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmTrash(true)}
                  className="memoria-hover inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Empty Trash ({trashedCount})
                </button>
              ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-[var(--border-hairline)] text-xs">
          <table className="w-full text-left">
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {[
                ['Cmd/Ctrl + W', 'Close current note tab'],
                ['Cmd/Ctrl + Shift + T', 'Reopen last closed tab'],
                ['Cmd/Ctrl + 1–9', 'Switch to Home (1) or note tab (2–9)'],
                ['Cmd/Ctrl + [ / ]', 'Toggle Document Tab outline / Vertical Toolbar'],
                ['Cmd/Ctrl + K', 'Quick search & command palette'],
                ['Cmd/Ctrl + Z / Shift+Z', 'Unified document & folder Undo / Redo'],
              ].map(([k, d]) => (
                <tr key={k}>
                  <td className="font-mono-code bg-[var(--bg-canvas)] px-3 py-2 text-[11px] font-medium">
                    {k}
                  </td>
                  <td className="px-3 py-2 text-[var(--text-secondary)]">{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </dialog>
  );
}
