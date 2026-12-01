import { PanelLeftClose } from 'lucide-react';
import type { Block, Folder } from '../../types/memoria.ts';
import { stripHtml } from '../../utils/assetHelpers.ts';

interface DocumentOutlinePanelProps {
  title: string;
  blocks: Block[];
  folderId: string | null;
  folders: Folder[];
  wordCount: number;
  onJumpToBlock: (blockId: string) => void;
  onChangeFolder: (folderId: string | null) => void;
  onClose: () => void;
}

export function DocumentOutlinePanel({
  title,
  blocks,
  folderId,
  folders,
  wordCount,
  onJumpToBlock,
  onChangeFolder,
  onClose,
}: DocumentOutlinePanelProps) {
  const headings = blocks.filter(
    (b) => b.type === 'h1' || b.type === 'h2' || b.type === 'h3'
  );

  return (
    <aside
      aria-label="Document outline"
      className="no-print fixed top-1/2 left-4 z-20 hidden max-h-[calc(100dvh-5rem)] w-56 -translate-y-1/2 flex-col bg-[var(--bg-canvas)] p-3.5 lg:flex"
    >
      <div className="mb-3 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
        <span className="font-editorial text-sm font-medium text-[var(--text-primary)]">
          Document Tab
        </span>
        <button
          type="button"
          onClick={onClose}
          title="Hide outline (Cmd/Ctrl + [)"
          aria-label="Hide document outline"
          className="memoria-hover flex h-6 w-6 items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <PanelLeftClose className="h-3.5 w-3.5" strokeWidth={1.5} />
        </button>
      </div>

      <div className="min-h-[140px] flex-1 overflow-y-auto">
        <div className="font-display mb-2 truncate px-1 text-sm text-[var(--text-primary)]">
          {title.trim() || 'Untitled'}
        </div>

        {headings.length === 0 ? (
          <p className="font-ui px-1 py-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
            Add H1–H3 headings to see your live document outline here.
          </p>
        ) : (
          <nav aria-label="Headings" className="space-y-0.5">
            {headings.map((h) => {
              const label = stripHtml(h.content).trim() || 'Untitled heading';
              const indent =
                h.type === 'h1'
                  ? 'pl-1.5 font-medium text-[13px]'
                  : h.type === 'h2'
                    ? 'pl-4 text-[12.5px]'
                    : 'pl-6 text-[12px] text-[var(--text-secondary)]';
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => onJumpToBlock(h.id)}
                  className={`memoria-hover font-editorial block w-full truncate rounded py-1 pr-1.5 text-left text-[var(--text-primary)] ${indent}`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      <div className="font-ui mt-3 space-y-2 border-t border-[var(--border-hairline)] pt-2.5 text-[11px] text-[var(--text-muted)]">
        <label className="block">
          <span className="sr-only">Folder</span>
          <select
            aria-label="Page folder"
            value={folderId ?? ''}
            onChange={(e) => onChangeFolder(e.target.value || null)}
            className="w-full rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-secondary)] focus:outline-none"
          >
            <option value="">Root workspace</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <div>
          {wordCount} words • {blocks.length} blocks
        </div>
      </div>
    </aside>
  );
}
