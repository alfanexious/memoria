import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearStore,
  deleteAssetFromDb,
  deleteFolderFromDb,
  deletePageFromDb,
  deleteVersionFromDb,
  getAllAssets,
  getAllFolders,
  getAllVersions,
  putAsset,
  putFolder,
  putPage,
  putVersion,
} from '../db/memoriaDb.ts';
import { runInitialMigration } from '../db/migrateLegacy.ts';
import {
  buildFolderPath,
  createFolderOnBackend,
  listenWorkspaceChanges,
  permanentlyDeleteOnBackend,
  readWorkspaceFromBackend,
  renameItemOnBackend,
  restoreItemOnBackend,
  syncNoteToBackend,
  trashItemOnBackend,
} from '../services/backend.ts';
import type {
  Block,
  Folder,
  Page,
  PageVersion,
  SortConfig,
  StoredAsset,
  TabSession,
} from '../types/memoria.ts';
import { readFileAsAsset } from '../utils/assetHelpers.ts';
import type { MemoriaBackup } from '../utils/exporters.ts';
import { planAutoSnapshot } from '../utils/versions.ts';

const TABS_STORAGE_KEY = 'memoria_tabs_v2';

interface WorkspaceSnapshot {
  pages: Page[];
  folders: Folder[];
  tabs: TabSession;
}

function loadTabSession(): TabSession {
  try {
    const raw = localStorage.getItem(TABS_STORAGE_KEY);
    if (!raw) return { openTabIds: [], activeTabId: 'home', closedTabIds: [] };
    const parsed = JSON.parse(raw) as Partial<TabSession>;
    return {
      openTabIds: Array.isArray(parsed.openTabIds) ? parsed.openTabIds : [],
      activeTabId: typeof parsed.activeTabId === 'string' ? parsed.activeTabId : 'home',
      closedTabIds: Array.isArray(parsed.closedTabIds) ? parsed.closedTabIds : [],
    };
  } catch {
    return { openTabIds: [], activeTabId: 'home', closedTabIds: [] };
  }
}

export function sortPages(pages: Page[], sort: SortConfig): Page[] {
  return [...pages].sort((a, b) => {
    if (sort.pinnedFirst && a.isPinned !== b.isPinned) {
      return Number(b.isPinned) - Number(a.isPinned);
    }
    switch (sort.order) {
      case 'updated_asc':
        return a.updatedAt.localeCompare(b.updatedAt);
      case 'created_desc':
        return b.createdAt.localeCompare(a.createdAt);
      case 'title_asc':
        return (a.title || 'Untitled').localeCompare(b.title || 'Untitled');
      case 'title_desc':
        return (b.title || 'Untitled').localeCompare(a.title || 'Untitled');
      case 'updated_desc':
      default:
        return b.updatedAt.localeCompare(a.updatedAt);
    }
  });
}

export function useWorkspace(sort: SortConfig) {
  const [pages, setPages] = useState<Page[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [assetsById, setAssetsById] = useState<Record<string, StoredAsset>>({});
  const [versions, setVersions] = useState<PageVersion[]>([]);
  const [tabs, setTabs] = useState<TabSession>(() => loadTabSession());
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');

  // Unified document + filesystem undo/redo stack
  const [history, setHistory] = useState<{
    past: WorkspaceSnapshot[];
    future: WorkspaceSnapshot[];
  }>({ past: [], future: [] });

  const stateRef = useRef({ pages, folders, tabs, assetsById });
  stateRef.current = { pages, folders, tabs, assetsById };
  const lastCoalesceRef = useRef<{ pageId: string; time: number; blockCount: number } | null>(null);
  const pendingWritesRef = useRef<Map<string, { timer: number; flush: () => void }>>(new Map());
  const versionsRef = useRef<PageVersion[]>(versions);
  versionsRef.current = versions;
  const snapshotTimersRef = useRef<Map<string, number>>(new Map());
  const editBurstStartRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    try {
      localStorage.setItem(TABS_STORAGE_KEY, JSON.stringify(tabs));
    } catch {
      // ignore
    }
  }, [tabs]);

  const loadAll = useCallback(async () => {
    const [loadedPages, loadedFolders, loadedAssets, loadedVersions, backendWs] =
      await Promise.all([
        runInitialMigration(),
        getAllFolders(),
        getAllAssets(),
        getAllVersions(),
        readWorkspaceFromBackend(),
      ]);

    const mergedPages = [...loadedPages];
    const mergedFolders = [...loadedFolders];

    if (backendWs) {
      // Sync external folders and notes from disk when running in Tauri
      const folderByPath = new Map<string, Folder>();
      for (const f of mergedFolders) {
        folderByPath.set(buildFolderPath(f.id, mergedFolders), f);
      }
      for (const bf of backendWs.folders) {
        if (!folderByPath.has(bf.path)) {
          const parent = bf.parentPath ? folderByPath.get(bf.parentPath) : undefined;
          const created: Folder = {
            id: crypto.randomUUID(),
            name: bf.name,
            parentId: parent?.id ?? null,
            createdAt: new Date().toISOString(),
          };
          mergedFolders.push(created);
          folderByPath.set(bf.path, created);
          void putFolder(created);
        }
      }
      const pageById = new Map(mergedPages.map((p) => [p.id, p]));
      const trashedSet = new Set(backendWs.trashedIds);
      for (const p of mergedPages) {
        if (trashedSet.has(p.id) && !p.isArchived) {
          p.isArchived = true;
          void putPage(p);
        }
      }
      for (const bn of backendWs.notes) {
        const existing = pageById.get(bn.id);
        const folderId = bn.folderPath ? (folderByPath.get(bn.folderPath)?.id ?? null) : null;
        const parseDiskBlocks = (): Block[] => {
          let blocks: Block[] = [];
          try {
            blocks = JSON.parse(bn.blocksJson);
          } catch {
            blocks = [];
          }
          if (!Array.isArray(blocks) || blocks.length === 0) {
            blocks = bn.markdown
              .split(/\r?\n/)
              .map((line) => ({ id: crypto.randomUUID(), type: 'paragraph' as const, content: line }));
          }
          return blocks;
        };
        if (!existing) {
          const created: Page = {
            id: bn.id,
            title: bn.title,
            folderId,
            blocks: parseDiskBlocks(),
            isPinned: bn.isPinned,
            isArchived: false,
            fontFamily: bn.fontFamily ?? undefined,
            createdAt: bn.createdAt || new Date().toISOString(),
            updatedAt: bn.updatedAt || new Date().toISOString(),
          };
          mergedPages.push(created);
          void putPage(created);
        } else if (bn.updatedAt && bn.updatedAt > existing.updatedAt) {
          const updated: Page = {
            ...existing,
            title: bn.title,
            folderId,
            blocks: parseDiskBlocks(),
            isPinned: bn.isPinned,
            fontFamily: bn.fontFamily ?? undefined,
            updatedAt: bn.updatedAt,
          };
          const idx = mergedPages.findIndex((p) => p.id === bn.id);
          if (idx !== -1) mergedPages[idx] = updated;
          void putPage(updated);
        }
      }
    }

    const referencedAssetIds = new Set<string>();
    for (const p of mergedPages) {
      for (const b of p.blocks) {
        if (b.assetId) referencedAssetIds.add(b.assetId);
      }
    }
    for (const v of loadedVersions) {
      for (const b of v.blocks) {
        if (b.assetId) referencedAssetIds.add(b.assetId);
      }
    }

    const assetMap: Record<string, StoredAsset> = {};
    for (const a of loadedAssets) {
      if (referencedAssetIds.has(a.id)) {
        assetMap[a.id] = a;
      } else {
        void deleteAssetFromDb(a.id);
      }
    }

    setPages(mergedPages);
    setFolders(mergedFolders);
    setAssetsById(assetMap);
    setVersions(loadedVersions);

    // Filter out tabs pointing to missing/archived pages
    const activeIds = new Set(mergedPages.filter((p) => !p.isArchived).map((p) => p.id));
    setTabs((prev) => {
      const validOpen = prev.openTabIds.filter((id) => activeIds.has(id));
      const nextActive =
        prev.activeTabId === 'home' || activeIds.has(prev.activeTabId)
          ? prev.activeTabId
          : validOpen[0] ?? 'home';
      return { ...prev, openTabIds: validOpen, activeTabId: nextActive };
    });

    if (navigator.storage?.persist) { void navigator.storage.persist(); }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
    let unlisten = () => {};
    void listenWorkspaceChanges(() => {
      void loadAll();
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten();
  }, [loadAll]);

  const pushSnapshot = useCallback((snapshot?: WorkspaceSnapshot) => {
    const snap = snapshot ?? {
      pages: stateRef.current.pages,
      folders: stateRef.current.folders,
      tabs: stateRef.current.tabs,
    };
    setHistory((h) => ({
      past: [...h.past.slice(-59), snap],
      future: [],
    }));
  }, []);

  const createAutoSnapshot = useCallback((page: Page) => {
    const plan = planAutoSnapshot(versionsRef.current, page);
    if (!plan) return;
    versionsRef.current = plan.next;
    setVersions(plan.next);
    void putVersion(plan.version);
    for (const id of plan.droppedIds) {
      void deleteVersionFromDb(id);
    }
  }, []);

  const scheduleAutoSnapshot = useCallback(
    (page: Page) => {
      const now = Date.now();
      const startedAt = editBurstStartRef.current.get(page.id) ?? now;
      editBurstStartRef.current.set(page.id, startedAt);

      const pending = snapshotTimersRef.current.get(page.id);
      if (pending) window.clearTimeout(pending);
      snapshotTimersRef.current.delete(page.id);

      const run = () => {
        snapshotTimersRef.current.delete(page.id);
        editBurstStartRef.current.set(page.id, Date.now());
        createAutoSnapshot(page);
      };

      if (now - startedAt >= 60_000) {
        run();
        return;
      }
      snapshotTimersRef.current.set(page.id, window.setTimeout(run, 5_000));
    },
    [createAutoSnapshot]
  );

  const persistPage = useCallback(
    (page: Page, currentFolders: Folder[], immediate = false) => {
      setSaveStatus('saving');
      const existing = pendingWritesRef.current.get(page.id);
      if (existing) {
        window.clearTimeout(existing.timer);
        pendingWritesRef.current.delete(page.id);
      }
      const flush = () => {
        pendingWritesRef.current.delete(page.id);
        void Promise.all([
          putPage(page),
          syncNoteToBackend(page, currentFolders),
        ])
          .then(() => {
            setSaveStatus('saved');
            scheduleAutoSnapshot(page);
          })
          .catch((err) => {
            console.warn('[Memoria] Failed to save page:', err);
            setSaveStatus('error');
          });
      };
      if (immediate) {
        flush();
        return;
      }
      const timer = window.setTimeout(flush, 350);
      pendingWritesRef.current.set(page.id, { timer, flush });
    },
    [scheduleAutoSnapshot]
  );

  useEffect(() => {
    const writes = pendingWritesRef.current;
    const snapshotTimers = snapshotTimersRef.current;
    const flushAll = () => {
      for (const entry of writes.values()) {
        window.clearTimeout(entry.timer);
        entry.flush();
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushAll();
    };
    window.addEventListener('pagehide', flushAll);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushAll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flushAll();
      for (const timer of snapshotTimers.values()) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const activePages = useMemo(
    () => sortPages(pages.filter((p) => !p.isArchived), sort),
    [pages, sort]
  );

  const trashedPages = useMemo(
    () => sortPages(pages.filter((p) => p.isArchived), sort),
    [pages, sort]
  );

  const openTabs = useMemo(
    () =>
      tabs.openTabIds
        .map((id) => pages.find((p) => p.id === id && !p.isArchived))
        .filter((p): p is Page => Boolean(p)),
    [pages, tabs.openTabIds]
  );

  const selectedPage = useMemo(
    () =>
      tabs.activeTabId === 'home'
        ? null
        : pages.find((p) => p.id === tabs.activeTabId && !p.isArchived) ?? null,
    [pages, tabs.activeTabId]
  );

  const openPageInTab = useCallback((pageId: string) => {
    setTabs((prev) => ({
      ...prev,
      openTabIds: prev.openTabIds.includes(pageId)
        ? prev.openTabIds
        : [...prev.openTabIds, pageId],
      activeTabId: pageId,
    }));
  }, []);

  const switchTab = useCallback((tabId: 'home' | string) => {
    setTabs((prev) => ({ ...prev, activeTabId: tabId }));
  }, []);

  const closeTab = useCallback((pageId: string) => {
    setTabs((prev) => {
      const idx = prev.openTabIds.indexOf(pageId);
      if (idx === -1) return prev;
      const nextOpen = prev.openTabIds.filter((id) => id !== pageId);
      let nextActive = prev.activeTabId;
      if (prev.activeTabId === pageId) {
        nextActive = nextOpen[idx] ?? nextOpen[idx - 1] ?? 'home';
      }
      return {
        openTabIds: nextOpen,
        activeTabId: nextActive,
        closedTabIds: [...prev.closedTabIds.slice(-19), pageId],
      };
    });
  }, []);

  const reopenClosedTab = useCallback(() => {
    setTabs((prev) => {
      const activeIds = new Set(stateRef.current.pages.filter((p) => !p.isArchived).map((p) => p.id));
      const candidate = [...prev.closedTabIds].reverse().find((id) => activeIds.has(id));
      if (!candidate) return prev;
      return {
        openTabIds: prev.openTabIds.includes(candidate)
          ? prev.openTabIds
          : [...prev.openTabIds, candidate],
        activeTabId: candidate,
        closedTabIds: prev.closedTabIds.filter((id) => id !== candidate),
      };
    });
  }, []);

  const reorderTabs = useCallback((fromId: string, toId: string) => {
    if (fromId === toId) return;
    setTabs((prev) => {
      const fromIdx = prev.openTabIds.indexOf(fromId);
      const toIdx = prev.openTabIds.indexOf(toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev.openTabIds];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, openTabIds: next };
    });
  }, []);

  const createPage = useCallback(
    (folderId: string | null = null, title = '', blocks?: Block[]) => {
      pushSnapshot();
      const now = new Date().toISOString();
      const newPage: Page = {
        id: crypto.randomUUID(),
        title,
        folderId,
        blocks:
          blocks && blocks.length > 0
            ? blocks
            : [{ id: crypto.randomUUID(), type: 'paragraph', content: '' }],
        isPinned: false,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
      };
      setPages((prev) => [newPage, ...prev]);
      setTabs((prev) => ({
        ...prev,
        openTabIds: [...prev.openTabIds, newPage.id],
        activeTabId: newPage.id,
      }));
      persistPage(newPage, stateRef.current.folders, true);
      return newPage;
    },
    [persistPage, pushSnapshot]
  );

  const updatePage = useCallback(
    (
      id: string,
      updater: Partial<Page> | ((prev: Page) => Page),
      options?: { forceSnapshot?: boolean }
    ) => {
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      const prevPages = stateRef.current.pages;
      const target = prevPages.find((p) => p.id === id);
      if (!target) return;

      const nextPage =
        typeof updater === 'function'
          ? { ...updater(target), updatedAt: now }
          : { ...target, ...updater, updatedAt: now };

      const last = lastCoalesceRef.current;
      const structuralChange =
        options?.forceSnapshot ||
        target.blocks.length !== nextPage.blocks.length ||
        target.folderId !== nextPage.folderId;

      const coalesce =
        !structuralChange &&
        last &&
        last.pageId === id &&
        nowMs - last.time < 450 &&
        last.blockCount === nextPage.blocks.length;

      if (!coalesce) {
        pushSnapshot();
      } else {
        setHistory((h) => ({ ...h, future: [] }));
      }
      lastCoalesceRef.current = {
        pageId: id,
        time: nowMs,
        blockCount: nextPage.blocks.length,
      };

      setPages((prev) => prev.map((p) => (p.id === id ? nextPage : p)));
      persistPage(nextPage, stateRef.current.folders, Boolean(structuralChange));
    },
    [persistPage, pushSnapshot]
  );

  const moveToTrash = useCallback(
    (id: string) => {
      pushSnapshot();
      const now = new Date().toISOString();
      setPages((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const next = { ...p, isArchived: true, isPinned: false, updatedAt: now };
          void putPage(next);
          return next;
        })
      );
      setTabs((prev) => {
        const nextOpen = prev.openTabIds.filter((tid) => tid !== id);
        return {
          ...prev,
          openTabIds: nextOpen,
          activeTabId: prev.activeTabId === id ? nextOpen[0] ?? 'home' : prev.activeTabId,
        };
      });
      void trashItemOnBackend(id);
    },
    [pushSnapshot]
  );

  const restorePage = useCallback(
    (id: string) => {
      pushSnapshot();
      const target = stateRef.current.pages.find((p) => p.id === id);
      const targetFolder = target?.folderId
        ? buildFolderPath(target.folderId, stateRef.current.folders)
        : '';
      const now = new Date().toISOString();
      setPages((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const next = { ...p, isArchived: false, updatedAt: now };
          persistPage(next, stateRef.current.folders, true);
          return next;
        })
      );
      void restoreItemOnBackend(id, undefined, targetFolder || undefined);
    },
    [persistPage, pushSnapshot]
  );

  const deletePagePermanently = useCallback((id: string) => {
    setPages((prev) => prev.filter((p) => p.id !== id));
    void deletePageFromDb(id);
    void permanentlyDeleteOnBackend(id);
  }, []);

  const emptyTrash = useCallback(async () => {
    const ids = stateRef.current.pages.filter((p) => p.isArchived).map((p) => p.id);
    setPages((prev) => prev.filter((p) => !p.isArchived));
    await Promise.all(
      ids.flatMap((id) => [deletePageFromDb(id), permanentlyDeleteOnBackend(id)])
    );
  }, []);

  const createFolder = useCallback(
    (name: string, parentId: string | null = null) => {
      pushSnapshot();
      const folder: Folder = {
        id: crypto.randomUUID(),
        name: name.trim() || 'Untitled Folder',
        parentId,
        createdAt: new Date().toISOString(),
      };
      const nextFolders = [...stateRef.current.folders, folder];
      setFolders(nextFolders);
      void putFolder(folder);
      void createFolderOnBackend(buildFolderPath(folder.id, nextFolders));
      return folder;
    },
    [pushSnapshot]
  );

  const renameFolder = useCallback(
    (id: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      pushSnapshot();
      const oldPath = buildFolderPath(id, stateRef.current.folders);
      const nextFolders = stateRef.current.folders.map((f) =>
        f.id === id ? { ...f, name: trimmed } : f
      );
      const newPath = buildFolderPath(id, nextFolders);
      setFolders(nextFolders);
      const updated = nextFolders.find((f) => f.id === id);
      if (updated) void putFolder(updated);
      if (oldPath && newPath && oldPath !== newPath) {
        void renameItemOnBackend(oldPath, newPath);
      }
    },
    [pushSnapshot]
  );

  const deleteFolder = useCallback(
    (id: string) => {
      pushSnapshot();
      const oldPath = buildFolderPath(id, stateRef.current.folders);
      const target = stateRef.current.folders.find((f) => f.id === id);
      const nextParent = target?.parentId ?? null;

      setFolders((prev) =>
        prev
          .filter((f) => f.id !== id)
          .map((f) => {
            if (f.parentId !== id) return f;
            const updated = { ...f, parentId: nextParent };
            void putFolder(updated);
            return updated;
          })
      );
      setPages((prev) =>
        prev.map((p) => {
          if (p.folderId !== id) return p;
          const updated = { ...p, folderId: nextParent };
          void putPage(updated);
          return updated;
        })
      );
      void deleteFolderFromDb(id);
      if (oldPath) void trashItemOnBackend(id, oldPath);
    },
    [pushSnapshot]
  );

  const applyHistory = useCallback((direction: 'undo' | 'redo') => {
    setHistory((h) => {
      const stack = direction === 'undo' ? h.past : h.future;
      if (stack.length === 0) return h;
      const target = stack[stack.length - 1];
      const current: WorkspaceSnapshot = {
        pages: stateRef.current.pages,
        folders: stateRef.current.folders,
        tabs: stateRef.current.tabs,
      };
      const currentPageById = new Map(current.pages.map((p) => [p.id, p]));
      const targetPageIds = new Set(target.pages.map((p) => p.id));
      for (const p of target.pages) {
        if (currentPageById.get(p.id) !== p) {
          void putPage(p);
          if (!p.isArchived) void syncNoteToBackend(p, target.folders);
          else void trashItemOnBackend(p.id);
        }
      }
      for (const p of current.pages) {
        if (!targetPageIds.has(p.id)) {
          void deletePageFromDb(p.id);
          void trashItemOnBackend(p.id);
        }
      }
      const currentFolderById = new Map(current.folders.map((f) => [f.id, f]));
      for (const f of target.folders) {
        if (currentFolderById.get(f.id) !== f) {
          void putFolder(f);
          void createFolderOnBackend(buildFolderPath(f.id, target.folders));
        }
      }
      setPages(target.pages);
      setFolders(target.folders);
      setTabs(target.tabs);
      lastCoalesceRef.current = null;
      return direction === 'undo'
        ? { past: h.past.slice(0, -1), future: [...h.future, current] }
        : { past: [...h.past, current], future: h.future.slice(0, -1) };
    });
  }, []);

  const undo = useCallback(() => applyHistory('undo'), [applyHistory]);
  const redo = useCallback(() => applyHistory('redo'), [applyHistory]);

  const savePageSnapshot = useCallback((page: Page) => {
    const version: PageVersion = {
      id: crypto.randomUUID(),
      pageId: page.id,
      title: page.title || 'Untitled',
      blocks: structuredClone(page.blocks),
      savedAt: new Date().toISOString(),
    };
    setVersions((prev) => [version, ...prev]);
    void putVersion(version);
    return version;
  }, []);

  const restorePageVersion = useCallback(
    (version: PageVersion) => {
      updatePage(
        version.pageId,
        {
          title: version.title,
          blocks: structuredClone(version.blocks),
        },
        { forceSnapshot: true }
      );
    },
    [updatePage]
  );

  const saveFileAsset = useCallback(async (file: File): Promise<StoredAsset> => {
    const asset = await readFileAsAsset(file);
    await putAsset(asset);
    setAssetsById((prev) => ({ ...prev, [asset.id]: asset }));
    return asset;
  }, []);

  const syncBackupToBackend = useCallback((targetPages: Page[], targetFolders: Folder[]) => {
    void Promise.all([
      ...targetFolders.map((f) => createFolderOnBackend(buildFolderPath(f.id, targetFolders))),
      ...targetPages.map((p) =>
        p.isArchived ? trashItemOnBackend(p.id) : syncNoteToBackend(p, targetFolders)
      ),
    ]);
  }, []);

  const restoreWorkspace = useCallback(async (backup: MemoriaBackup) => {
    await Promise.all([
      clearStore('pages'),
      clearStore('folders'),
      clearStore('assets'),
      clearStore('versions'),
    ]);
    await Promise.all([
      ...backup.pages.map((p) => putPage(p)),
      ...backup.folders.map((f) => putFolder(f)),
      ...backup.assets.map((a) => putAsset(a)),
    ]);
    const assetMap: Record<string, StoredAsset> = {};
    for (const a of backup.assets) assetMap[a.id] = a;
    setPages(backup.pages);
    setFolders(backup.folders);
    setAssetsById(assetMap);
    setVersions([]);
    setHistory({ past: [], future: [] });
    setTabs({ openTabIds: [], activeTabId: 'home', closedTabIds: [] });
    syncBackupToBackend(backup.pages, backup.folders);
  }, [syncBackupToBackend]);

  const mergeWorkspace = useCallback(async (backup: MemoriaBackup) => {
    const pageMap = new Map(stateRef.current.pages.map((p) => [p.id, p]));
    for (const page of backup.pages) pageMap.set(page.id, page);
    const folderMap = new Map(stateRef.current.folders.map((f) => [f.id, f]));
    for (const folder of backup.folders) folderMap.set(folder.id, folder);
    const assetMap = { ...stateRef.current.assetsById };
    for (const asset of backup.assets) assetMap[asset.id] = asset;

    const mergedPages = [...pageMap.values()];
    const mergedFolders = [...folderMap.values()];
    setPages(mergedPages);
    setFolders(mergedFolders);
    setAssetsById(assetMap);

    await Promise.all([
      ...backup.pages.map((p) => putPage(p)),
      ...backup.folders.map((f) => putFolder(f)),
      ...backup.assets.map((a) => putAsset(a)),
    ]);
    syncBackupToBackend(backup.pages, mergedFolders);
    return { pages: backup.pages.length };
  }, [syncBackupToBackend]);

  return {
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
    saveStatus,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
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
  };
}
