import { useCallback, useEffect, useState } from 'react';
import { PanelLeftOpen, Plus } from 'lucide-react';
import { PageEditor } from './components/Editor/PageEditor.tsx';
import { CommandPalette } from './components/Modals/CommandPalette.tsx';
import { ExportModal } from './components/Modals/ExportModal.tsx';
import { SettingsView } from './components/Settings/SettingsView.tsx';
import { DashboardSidebar } from './components/Sidebar/DashboardSidebar.tsx';
import { Toast, type ToastMessage } from './components/Toast.tsx';
import { useSettings } from './hooks/useSettings.ts';
import { useWorkspace } from './hooks/useWorkspace.ts';
import {
  createFullBackupJson,
  downloadFile,
  parseFullBackupJson,
} from './utils/exporters.ts';

export default function App() {
  const { settings, updateSettings } = useSettings();
  const {
    loading,
    pages,
    activePages,
    trashedPages,
    folders,
    assetsById,
    selectedPage,
    selectedPageId,
    setSelectedPageId,
    saveStatus,
    canUndo,
    canRedo,
    undoPage,
    redoPage,
    createPage,
    updatePage,
    togglePin,
    moveToTrash,
    restorePage,
    deletePagePermanently,
    emptyTrash,
    createFolder,
    renameFolder,
    toggleFolderExpand,
    deleteFolder,
    saveFileAsset,
    restoreWorkspace,
  } = useWorkspace(settings.sort);

  const [activeView, setActiveView] = useState<'editor' | 'settings'>('editor');
  const [searchOpen, setSearchOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string) => {
    setToast({ id: crypto.randomUUID(), text });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const handleCreatePage = useCallback(
    (folderId: string | null = null) => {
      createPage(folderId);
      setActiveView('editor');
    },
    [createPage]
  );

  const handleExportFullBackup = () => {
    const date = new Date().toISOString().slice(0, 10);
    const json = createFullBackupJson(
      pages,
      folders,
      Object.values(assetsById),
      settings
    );
    downloadFile(
      `memoria-backup-${date}.json`,
      json,
      'application/json;charset=utf-8'
    );
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      const text = await file.text();
      const backup = parseFullBackupJson(text);
      await restoreWorkspace(backup);
      if (backup.settings) {
        updateSettings(backup.settings);
      }
      showToast(`Restored ${backup.pages.length} pages`);
    } catch {
      showToast('Invalid Memoria backup file');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        updateSettings({ sidebarOpen: !settings.sidebarOpen });
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleCreatePage(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCreatePage, settings.sidebarOpen, updateSettings]);

  if (loading) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-[var(--bg-editor)] text-sm text-[var(--text-muted)]">
        Loading Memoria…
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[var(--bg-editor)] text-[var(--text-primary)]">
      {settings.sidebarOpen && (
        <DashboardSidebar
          folders={folders}
          activePages={activePages}
          trashedPages={trashedPages}
          selectedPageId={selectedPageId}
          activeView={activeView}
          sort={settings.sort}
          onSelectPage={(id) => {
            setSelectedPageId(id);
            setActiveView('editor');
          }}
          onCreatePage={handleCreatePage}
          onCreateFolder={createFolder}
          onToggleFolder={toggleFolderExpand}
          onRenameFolder={renameFolder}
          onDeleteFolder={deleteFolder}
          onMovePage={(pageId, folderId) => updatePage(pageId, { folderId })}
          onRestorePage={restorePage}
          onDeletePagePermanently={deletePagePermanently}
          onSortChange={(sort) => updateSettings({ sort })}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenSettings={() => setActiveView('settings')}
          onOpenExport={() => setExportOpen(true)}
          onCollapseSidebar={() => updateSettings({ sidebarOpen: false })}
        />
      )}

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {activeView === 'settings' ? (
          <SettingsView
            settings={settings}
            trashedCount={trashedPages.length}
            onUpdateSettings={updateSettings}
            onOpenSidebar={() => updateSettings({ sidebarOpen: true })}
            onBackToEditor={() => setActiveView('editor')}
            onExportBackup={() => {
              handleExportFullBackup();
              showToast('Exported Memoria backup');
            }}
            onRestoreBackup={(f) => void handleRestoreBackup(f)}
            onEmptyTrash={() => {
              void emptyTrash().then(() => showToast('Trash emptied'));
            }}
          />
        ) : selectedPage ? (
          <PageEditor
            page={selectedPage}
            folders={folders}
            assetsById={assetsById}
            settings={settings}
            saveStatus={saveStatus}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={() => undoPage(selectedPage.id)}
            onRedo={() => redoPage(selectedPage.id)}
            onOpenSidebar={() => updateSettings({ sidebarOpen: true })}
            onUpdatePage={(updater) => updatePage(selectedPage.id, updater)}
            onTogglePin={() => togglePin(selectedPage.id)}
            onMoveToTrash={() => moveToTrash(selectedPage.id)}
            onSaveAsset={saveFileAsset}
            onOpenExport={() => setExportOpen(true)}
            onToast={showToast}
          />
        ) : (
          <div className="flex h-full flex-col">
            {!settings.sidebarOpen && (
              <div className="flex h-11 items-center border-b border-[var(--border-hairline)] px-4">
                <button
                  type="button"
                  onClick={() => updateSettings({ sidebarOpen: true })}
                  aria-label="Open sidebar"
                  className="flex h-7 w-7 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                >
                  <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            )}
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <h2 className="font-editorial-serif text-xl font-semibold text-[var(--text-primary)]">
                No page selected
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Pick a page from the sidebar or start a blank note.
              </p>
              <button
                type="button"
                onClick={() => handleCreatePage(null)}
                className="mt-4 inline-flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-sidebar)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                New page
              </button>
            </div>
          </div>
        )}
      </main>

      <CommandPalette
        open={searchOpen}
        pages={activePages}
        folders={folders}
        onClose={() => setSearchOpen(false)}
        onSelectPage={(id) => {
          setSelectedPageId(id);
          setActiveView('editor');
        }}
        onCreatePage={() => handleCreatePage(null)}
      />

      <ExportModal
        open={exportOpen}
        page={selectedPage}
        assetsById={assetsById}
        onExportFullBackup={handleExportFullBackup}
        onClose={() => setExportOpen(false)}
        onToast={showToast}
      />

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
