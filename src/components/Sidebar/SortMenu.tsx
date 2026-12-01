import { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Check, Pin } from 'lucide-react';
import type { SortConfig, SortOrder } from '../../types/memoria.ts';

interface SortMenuProps {
  sort: SortConfig;
  onChange: (next: SortConfig) => void;
}

const SORT_OPTIONS: { id: SortOrder; label: string }[] = [
  { id: 'updated_desc', label: 'Last Edited (Newest)' },
  { id: 'updated_asc', label: 'Last Edited (Oldest)' },
  { id: 'created_desc', label: 'Created Date (Newest)' },
  { id: 'title_asc', label: 'Title (A → Z)' },
  { id: 'title_desc', label: 'Title (Z → A)' },
];

export function SortMenu({ sort, onChange }: SortMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Sort pages"
        title="Sort pages"
        className="flex h-6 w-6 items-center justify-center rounded text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
      >
        <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.5} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1 w-52 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-md"
        >
          <div className="px-2 py-1 text-[11px] font-medium text-[var(--text-muted)]">
            Sort pages by
          </div>
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="menuitemradio"
              aria-checked={sort.order === opt.id}
              onClick={() => {
                onChange({ ...sort, order: opt.id });
                setOpen(false);
              }}
              className="flex h-7 w-full items-center justify-between rounded px-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              <span>{opt.label}</span>
              {sort.order === opt.id && (
                <Check className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
              )}
            </button>
          ))}
          <div className="my-1 border-t border-[var(--border-hairline)]" />
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={sort.pinnedFirst}
            onClick={() => onChange({ ...sort, pinnedFirst: !sort.pinnedFirst })}
            className="flex h-7 w-full items-center justify-between rounded px-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <Pin className="h-3 w-3 text-[var(--text-secondary)]" strokeWidth={1.5} />
              Pinned First
            </span>
            {sort.pinnedFirst && (
              <Check className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
