import { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Download,
  Moon,
  MoreHorizontal,
  Power,
  Settings,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { Page, ThemeMode } from '../../types/memoria.ts';

interface TopTabBarProps {
  openTabs: Page[];
  activeTabId: 'home' | string;
  theme: ThemeMode;
  autohideHeader: boolean;
  onSelectTab: (id: 'home' | string) => void;
  onCloseTab: (id: string) => void;
  onReorderTabs: (fromId: string, toId: string) => void;
  onToggleTheme: () => void;
  onOpenHistory: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onImportFile: (file: File) => void;
  onShutdown: () => void;
  onHeaderVisibilityChange?: (visible: boolean) => void;
}

export function TopTabBar({
  openTabs,
  activeTabId,
  theme,
  autohideHeader,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
  onToggleTheme,
  onOpenHistory,
  onOpenExport,
  onOpenSettings,
  onImportFile,
  onShutdown,
  onHeaderVisibilityChange,
}: TopTabBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [barHovered, setBarHovered] = useState(false);
  const [dragTabId, setDragTabId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const isEditorMode = activeTabId !== 'home' && autohideHeader;
  const showBar = !isEditorMode || barHovered || menuOpen;

  useEffect(() => {
    onHeaderVisibilityChange?.(showBar);
  }, [onHeaderVisibilityChange, showBar]);

  useEffect(() => {
    const activeEl = tabRefs.current[activeTabId];
    activeEl?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeTabId]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <div
      onMouseEnter={() => setBarHovered(true)}
      onMouseLeave={() => setBarHovered(false)}
      onFocus={() => setBarHovered(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setBarHovered(false);
        }
      }}
      className={isEditorMode ? 'no-print fixed inset-x-0 top-0 z-40 h-3' : 'no-print shrink-0'}
    >
      <header
        className={`memoria-topbar flex h-10 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 select-none transition-all duration-200 ${
          isEditorMode
            ? showBar
              ? 'translate-y-0 opacity-100 shadow-sm'
              : '-translate-y-full opacity-0 pointer-events-none'
            : ''
        }`}
      >
      <div className="flex min-w-0 flex-1 items-center">
        {/* Pinned Memoria Home Tab */}
        <button
          ref={(el) => {
            tabRefs.current.home = el;
          }}
          type="button"
          role="tab"
          aria-selected={activeTabId === 'home'}
          onClick={() => onSelectTab('home')}
          className="memoria-brand memoria-hover flex h-10 shrink-0 items-center px-2.5 font-display text-lg font-bold tracking-tight text-[var(--text-primary)]"
        >
          Memoria
        </button>

        <span
          aria-hidden="true"
          className="mx-1 h-4 w-px shrink-0 bg-[var(--border-hairline)]"
        />

        {/* Scrollable Note Tabs */}
        <div
          role="tablist"
          aria-label="Open notes"
          {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
          className="flex min-w-0 items-center overflow-x-auto"
        >
          {openTabs.map((tab, idx) => {
            const isActive = activeTabId === tab.id;
            return (
              <div key={tab.id} className="flex shrink-0 items-center">
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-px bg-[var(--border-hairline)]"
                  />
                )}
                <div
                  draggable
                  onDragStart={(e) => {
                    setDragTabId(tab.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', tab.id);
                  }}
                  onDragOver={(e) => {
                    if (dragTabId && dragTabId !== tab.id) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragTabId && dragTabId !== tab.id) {
                      onReorderTabs(dragTabId, tab.id);
                    }
                    setDragTabId(null);
                  }}
                  onDragEnd={() => setDragTabId(null)}
                  className={`group relative flex items-center ${dragTabId === tab.id ? 'opacity-50' : ''}`}
                >
                  <button
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectTab(tab.id)}
                    onAuxClick={(e) => {
                      if (e.button === 1) {
                        e.preventDefault();
                        onCloseTab(tab.id);
                      }
                    }}
                    className={`memoria-hover flex h-10 max-w-48 items-center gap-1.5 pr-7 pl-3 font-editorial text-[15px] transition ${
                      isActive
                        ? 'font-medium text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="truncate">{tab.title.trim() || 'Untitled'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    aria-label={`Close ${tab.title.trim() || 'Untitled'}`}
                    title="Close tab (Cmd/Ctrl + W)"
                    className={`absolute right-1.5 flex h-4 w-4 items-center justify-center rounded text-[var(--text-muted)] transition hover:bg-[var(--bg-active)] hover:text-[var(--text-primary)] ${
                      isActive ? 'opacity-75' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    <X className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right utilities: divider | Theme Toggle | More Menu */}
      <div className="flex shrink-0 items-center gap-1 pl-2">
        <span
          aria-hidden="true"
          className="mr-1 h-4 w-px bg-[var(--border-hairline)]"
        />
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          className="memoria-hover flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Workspace menu"
            title="Menu"
            className="memoria-hover flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="font-display absolute right-0 z-50 mt-1.5 w-48 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 shadow-lg"
            >
              {activeTabId !== 'home' && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenHistory();
                  }}
                  className="memoria-hover flex h-8 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-[var(--text-primary)]"
                >
                  <Clock className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                  <span>Version History</span>
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenExport();
                }}
                className="memoria-hover flex h-8 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-[var(--text-primary)]"
              >
                <Download className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                <span>Export / Save As…</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  importInputRef.current?.click();
                }}
                className="memoria-hover flex h-8 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-[var(--text-primary)]"
              >
                <Upload className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                <span>Import File…</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
                className="memoria-hover flex h-8 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-[var(--text-primary)]"
              >
                <Settings className="h-3.5 w-3.5 text-[var(--text-secondary)]" strokeWidth={1.5} />
                <span>Settings</span>
              </button>
              <div className="my-1 border-t border-[var(--border-hairline)]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onShutdown();
                }}
                className="memoria-hover flex h-8 w-full items-center gap-2 rounded px-2.5 text-left text-xs text-red-500"
              >
                <Power className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Shutdown</span>
              </button>
            </div>
          )}
        </div>
        </div>
        <input
          ref={importInputRef}
          type="file"
          accept=".md,.markdown,.txt,.html,.htm,.json,application/json,text/markdown,text/plain,text/html"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImportFile(file);
            e.target.value = '';
          }}
          className="hidden"
        />
      </header>
    </div>
  );
}
