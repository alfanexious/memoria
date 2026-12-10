import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { PageEditor } from './components/Editor/PageEditor.tsx';
import { HomeView } from './components/Home/HomeView.tsx';
import { TopTabBar } from './components/Tabs/TopTabBar.tsx';
import { Toast, type ToastMessage } from './components/Toast.tsx';

const CommandPalette = lazy(() =>
  import('./components/Modals/CommandPalette.tsx').then((m) => ({ default: m.CommandPalette }))
);
const ExportModal = lazy(() =>
  import('./components/Modals/ExportModal.tsx').then((m) => ({ default: m.ExportModal }))
);
const VersionHistoryModal = lazy(() =>
  import('./components/Modals/VersionHistoryModal.tsx').then((m) => ({
    default: m.VersionHistoryModal,
  }))
);
const SettingsView = lazy(() =>
  import('./components/Settings/SettingsView.tsx').then((m) => ({ default: m.SettingsView }))
);
import { useSettings } from './hooks/useSettings.ts';
import { useWorkspace } from './hooks/useWorkspace.ts';
import { listSystemFonts, shutdownApp } from './services/backend.ts';
import {
  createFullBackupJson,
  downloadFile,
  parseFullBackupJson,
  sanitizeFileName,
} from './utils/exporters.ts';
import { parseTextImport } from './utils/importers.ts';

export default function App() {
  const { settings, updateSettings } = useSettings();
  const {
    loading,
    pages,
    activePages,
    trashedPages,
    folders,
    assetsById,
    versions,
    tabs,
    openTabs,
    selectedPage,
    canUndo,
    canRedo,
    undo,
    redo,
    openPageInTab,
    switchTab,
    closeTab,
    reopenClosedTab,
    reorderTabs,
    createPage,
    updatePage,
    moveToTrash,
    restorePage,
    deletePagePermanently,
    emptyTrash,
    createFolder,
    renameFolder,
    deleteFolder,
    savePageSnapshot,
    restorePageVersion,
    saveFileAsset,
    restoreWorkspace,
    mergeWorkspace,
  } = useWorkspace(settings.sort);

  const [systemFonts, setSystemFonts] = useState<string[]>([
    'Cormorant Garamond',
    'DM Serif Display',
    'Playfair Display',
    'Georgia',
    'Inter',
    'JetBrains Mono',
  ]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    void listSystemFonts().then(setSystemFonts);
  }, []);

  const showToast = useCallback((text: string) => {
    setToast({ id: crypto.randomUUID(), text });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const handleExportFullBackup = (customBaseName?: string) => {
    const date = new Date().toISOString().slice(0, 10);
    const baseName = sanitizeFileName(
      customBaseName ?? '',
      `memoria-backup-${date}`,
      '.json'
    );
    const json = createFullBackupJson(
      pages,
      folders,
      Object.values(assetsById),
      settings
    );
    downloadFile(
      `${baseName}.json`,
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

  const handleImportFile = async (file: File, folderId: string | null) => {
    try {
      const text = await file.text();
      if (file.name.toLowerCase().endsWith('.json')) {
        const backup = parseFullBackupJson(text);
        const result = await mergeWorkspace(backup);
        if (backup.settings) {
          updateSettings(backup.settings);
        }
        showToast(`Merged ${result.pages} pages from backup`);
        return;
      }
      const parsed = parseTextImport(file.name, text);
      createPage(folderId, parsed.title, parsed.blocks);
      showToast(`Imported ${file.name}`);
    } catch {
      showToast('Could not import that file');
    }
  };

  const handleShutdown = async () => {
    try {
      await shutdownApp();
      showToast('Shutting down Memoria…');
    } catch {
      showToast('Could not reach dev server to shut down');
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      const key = e.key.toLowerCase();
      if (key === 't' && e.shiftKey) {
        e.preventDefault();
        reopenClosedTab();
      } else if (key === 'w') {
        if (tabs.activeTabId !== 'home') {
          e.preventDefault();
          closeTab(tabs.activeTabId);
        }
      } else if (key === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === '[') {
        e.preventDefault();
        updateSettings({ leftOutlineOpen: !settings.leftOutlineOpen });
      } else if (e.key === ']') {
        e.preventDefault();
        updateSettings({ rightToolbarOpen: !settings.rightToolbarOpen });
      } else if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        const n = Number(e.key);
        if (n === 1) {
          switchTab('home');
        } else {
          const tab = openTabs[n - 2];
          if (tab) switchTab(tab.id);
        }
      } else if (key === 'z' && tabs.activeTabId === 'home') {
        e.preventDefault();
        if (e.shiftKey) {
          if (canRedo) {
            redo();
            showToast('Redid workspace action');
          }
        } else if (canUndo) {
          undo();
          showToast('Undid workspace action');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canRedo,
    canUndo,
    closeTab,
    createPage,
    openTabs,
    redo,
    reopenClosedTab,
    settings.leftOutlineOpen,
    settings.rightToolbarOpen,
    showToast,
    switchTab,
    tabs.activeTabId,
    undo,
    updateSettings,
  ]);

  const pageVersions = useMemo(
    () =>
      selectedPage
        ? versions
            .filter((v) => v.pageId === selectedPage.id)
            .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
        : [],
    [selectedPage, versions]
  );

  if (loading) {
    return (
      <div className="font-editorial flex h-dvh w-screen items-center justify-center bg-[var(--bg-canvas)] text-base text-[var(--text-muted)]">
        Loading Memoria…
      </div>
    );
  }

  return (
    <div className="print-shell flex h-dvh w-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopTabBar
        openTabs={openTabs}
        activeTabId={tabs.activeTabId}
        theme={settings.theme}
        autohideHeader={settings.autohideHeader}
        onSelectTab={switchTab}
        onCloseTab={closeTab}
        onReorderTabs={reorderTabs}
        onToggleTheme={() =>
          updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onImportFile={(file) => void handleImportFile(file, null)}
        onShutdown={() => void handleShutdown()}
        onHeaderVisibilityChange={setHeaderVisible}
      />

      {tabs.activeTabId === 'home' || !selectedPage ? (
        <HomeView
          pages={activePages}
          trashedPages={trashedPages}
          folders={folders}
          sort={settings.sort}
          onOpenPage={openPageInTab}
          onCreatePage={(folderId) => createPage(folderId)}
          onCreateFolder={createFolder}
          onRenameFolder={renameFolder}
          onDeleteFolder={deleteFolder}
          onTogglePin={(id) =>
            updatePage(
              id,
              (p) => ({ ...p, isPinned: !p.isPinned }),
              { forceSnapshot: true }
            )
          }
          onMoveToTrash={(id) => {
            moveToTrash(id);
            showToast('Moved to Trash (Cmd/Ctrl+Z to undo)');
          }}
          onRestorePage={restorePage}
          onDeletePagePermanently={deletePagePermanently}
          onMovePageToFolder={(id, folderId) =>
            updatePage(id, { folderId }, { forceSnapshot: true })
          }
          onImportFile={handleImportFile}
          onSortChange={(sort) => updateSettings({ sort })}
          onOpenSearch={() => setSearchOpen(true)}
        />
      ) : (
        <PageEditor
          page={selectedPage}
          allPages={activePages}
          folders={folders}
          assetsById={assetsById}
          systemFonts={systemFonts}
          settings={settings}
          headerVisible={headerVisible}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onUpdatePage={(updater, opts) =>
            updatePage(selectedPage.id, updater, opts)
          }
          onOpenLinkedPage={openPageInTab}
          onCreateLinkedPage={(title) => createPage(selectedPage.folderId, title)}
          onToggleLeftOutline={() =>
            updateSettings({ leftOutlineOpen: !settings.leftOutlineOpen })
          }
          onToggleRightToolbar={() =>
            updateSettings({ rightToolbarOpen: !settings.rightToolbarOpen })
          }
          onSaveAsset={saveFileAsset}
          onOpenHistory={() => setHistoryOpen(true)}
          onToast={showToast}
        />
      )}

      <Suspense fallback={null}>
        {searchOpen && (
          <CommandPalette
            open={searchOpen}
            pages={activePages}
            folders={folders}
            onClose={() => setSearchOpen(false)}
            onSelectPage={openPageInTab}
            onCreatePage={() => createPage(null)}
          />
        )}

        {exportOpen && (
          <ExportModal
            open={exportOpen}
            page={selectedPage}
            assetsById={assetsById}
            onExportFullBackup={handleExportFullBackup}
            onClose={() => setExportOpen(false)}
            onToast={showToast}
          />
        )}

        {settingsOpen && (
          <SettingsView
            open={settingsOpen}
            settings={settings}
            systemFonts={systemFonts}
            trashedCount={trashedPages.length}
            onUpdateSettings={updateSettings}
            onExportBackup={() => {
              handleExportFullBackup();
              showToast('Exported Memoria backup');
            }}
            onRestoreBackup={(f) => void handleRestoreBackup(f)}
            onEmptyTrash={() => {
              void emptyTrash().then(() => showToast('Trash emptied'));
            }}
            onClose={() => setSettingsOpen(false)}
          />
        )}

        {historyOpen && (
          <VersionHistoryModal
            open={historyOpen}
            page={selectedPage}
            versions={pageVersions}
            onSaveSnapshot={(p) => {
              savePageSnapshot(p);
              showToast('Saved timestamped snapshot');
            }}
            onRestoreVersion={(v) => {
              restorePageVersion(v);
              showToast('Restored version snapshot');
            }}
            onClose={() => setHistoryOpen(false)}
          />
        )}
      </Suspense>

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
