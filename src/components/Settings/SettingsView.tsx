import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Download, PanelLeftOpen, Trash2, Upload } from 'lucide-react';
import { getWorkspaceStats } from '../../db/memoriaDb.ts';
import type {
  AppSettings,
  FontFamily,
  FontSize,
  ThemeMode,
} from '../../types/memoria.ts';
import { formatBytes } from '../../utils/assetHelpers.ts';

interface SettingsViewProps {
  settings: AppSettings;
  trashedCount: number;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenSidebar: () => void;
  onBackToEditor: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => void;
  onEmptyTrash: () => void;
}

export function SettingsView({
  settings,
  trashedCount,
  onUpdateSettings,
  onOpenSidebar,
  onBackToEditor,
  onExportBackup,
  onRestoreBackup,
  onEmptyTrash,
}: SettingsViewProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [stats, setStats] = useState<{
    pageCount: number;
    assetCount: number;
    estimatedBytes: number;
  } | null>(null);
  const [confirmTrash, setConfirmTrash] = useState(false);

  useEffect(() => {
    void getWorkspaceStats().then(setStats);
  }, [trashedCount]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onRestoreBackup(file);
      e.target.value = '';
    }
  };

  return (
    <section className="flex h-full flex-1 flex-col overflow-hidden bg-[var(--bg-editor)]">
      <header className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-4">
        <div className="flex items-center gap-2">
          {!settings.sidebarOpen && (
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="Open sidebar"
              className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
          <button
            type="button"
            onClick={onBackToEditor}
            className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
            Back to editor
          </button>
        </div>
        <span className="text-xs text-[var(--text-muted)]">Memoria Settings</span>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-8 sm:px-12">
        <div className="mx-auto max-w-2xl space-y-8">
          <div>
            <h1 className="font-editorial-serif text-2xl font-bold text-[var(--text-primary)]">
              Settings
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Customize typography, appearance, offline storage, and shortcuts.
            </p>
          </div>

          {/* Typography */}
          <div className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Typography
            </h2>

            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Default font family
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Serif is the default editorial writing face.
                </div>
              </div>
              <div className="flex gap-1.5">
                {(['serif', 'sans', 'mono'] as FontFamily[]).map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => onUpdateSettings({ fontFamily: font })}
                    className={`rounded border px-3 py-1.5 text-xs capitalize transition ${
                      settings.fontFamily === font
                        ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {font}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Base text size
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Adjust comfortable reading density.
                </div>
              </div>
              <div className="flex gap-1.5">
                {(['small', 'normal', 'large'] as FontSize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onUpdateSettings({ fontSize: size })}
                    className={`rounded border px-3 py-1.5 text-xs capitalize transition ${
                      settings.fontSize === size
                        ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Appearance */}
          <div className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Appearance
            </h2>

            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">Theme</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Choose Light, Warm Paper, or Dark mode.
                </div>
              </div>
              <div className="flex gap-1.5">
                {([
                  { id: 'light', label: 'Light' },
                  { id: 'warm', label: 'Warm Paper' },
                  { id: 'dark', label: 'Dark' },
                ] as { id: ThemeMode; label: string }[]).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: t.id })}
                    className={`rounded border px-3 py-1.5 text-xs transition ${
                      settings.theme === t.id
                        ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Default page width
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Editorial 740px reading column or Full Width canvas.
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ fullWidth: false })}
                  className={`rounded border px-3 py-1.5 text-xs ${
                    !settings.fullWidth
                      ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium'
                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  Editorial (740px)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ fullWidth: true })}
                  className={`rounded border px-3 py-1.5 text-xs ${
                    settings.fullWidth
                      ? 'border-[var(--text-primary)] bg-[var(--bg-active)] font-medium'
                      : 'border-[var(--border-hairline)] text-[var(--text-secondary)]'
                  }`}
                >
                  Full Width
                </button>
              </div>
            </div>
          </div>

          {/* Storage & Data Management */}
          <div className="space-y-4 border-t border-[var(--border-hairline)] pt-6">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Storage & Data Management
            </h2>

            <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-sidebar)] p-4">
              <div className="text-sm font-medium text-[var(--text-primary)]">
                IndexedDB Offline Storage
              </div>
              <div className="mt-1 text-xs text-[var(--text-secondary)]">
                {stats
                  ? `${formatBytes(stats.estimatedBytes)} used • ${stats.pageCount} Pages • ${stats.assetCount} Attachments`
                  : 'Calculating storage usage…'}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onExportBackup}
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-editor)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Export Full Backup (.json)
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-editor)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Restore Backup (.json)
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {trashedCount > 0 && (
                  confirmTrash ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onEmptyTrash();
                          setConfirmTrash(false);
                        }}
                        className="rounded bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                      >
                        Confirm Empty ({trashedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmTrash(false)}
                        className="rounded border border-[var(--border-hairline)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmTrash(true)}
                      className="inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-[var(--bg-hover)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Empty Trash ({trashedCount})
                    </button>
                  )
                )}
              </div>
            </div>
          </div>

          {/* Keyboard Shortcuts */}
          <div className="space-y-3 border-t border-[var(--border-hairline)] pt-6">
            <h2 className="text-xs font-semibold tracking-wider text-[var(--text-muted)] uppercase">
              Keyboard Shortcuts & Slash Triggers
            </h2>
            <div className="overflow-hidden rounded-md border border-[var(--border-hairline)] text-xs">
              <table className="w-full text-left">
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {[
                    ['Cmd/Ctrl + K', 'Open quick search & command palette'],
                    ['Cmd/Ctrl + \\', 'Collapse or expand sidebar'],
                    ['Alt + N', 'Create a new page'],
                    ['/', 'Open block command menu on any empty line'],
                    ['# , ## , ### + Space', 'Convert block to Heading 1 / 2 / 3'],
                    ['-  or 1.  + Space', 'Bullet or Numbered list'],
                    ['[]  + Space', 'Interactive To-do checkbox'],
                    ['>  + Space / ---', 'Blockquote / Divider'],
                  ].map(([key, desc]) => (
                    <tr key={key}>
                      <td className="bg-[var(--bg-sidebar)] px-3 py-2 font-editorial-mono text-[11px] font-medium text-[var(--text-primary)]">
                        {key}
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
