import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearStore,
  deleteFolderFromDb,
  deletePageFromDb,
  getAllAssets,
  getAllFolders,
  putAsset,
  putFolder,
  putPage,
} from '../db/memoriaDb.ts';
import { runInitialMigration } from '../db/migrateLegacy.ts';
import type { Block, Folder, Page, SortConfig, StoredAsset } from '../types/memoria.ts';
import { readFileAsAsset } from '../utils/assetHelpers.ts';
import type { MemoriaBackup } from '../utils/exporters.ts';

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
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [history, setHistory] = useState<{
    past: Record<string, Page[]>;
    future: Record<string, Page[]>;
  }>({ past: {}, future: {} });
  const lastPushRef = useRef<{ pageId: string; time: number; blockCount: number } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [loadedPages, loadedFolders, loadedAssets] = await Promise.all([
        runInitialMigration(),
        getAllFolders(),
        getAllAssets(),
      ]);
      if (!active) return;

      const assetMap: Record<string, StoredAsset> = {};
      for (const a of loadedAssets) {
        assetMap[a.id] = a;
      }
      setPages(loadedPages);
      setFolders(loadedFolders);
      setAssetsById(assetMap);

      const firstActive = sortPages(
        loadedPages.filter((p) => !p.isArchived),
        sort
      )[0];
      setSelectedPageId(firstActive?.id ?? null);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
    // Boot once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistPage = useCallback((page: Page) => {
    setSaveStatus('saving');
    void putPage(page).then(() => setSaveStatus('saved'));
  }, []);

  const activePages = useMemo(
    () => sortPages(pages.filter((p) => !p.isArchived), sort),
    [pages, sort]
  );

  const trashedPages = useMemo(
    () => sortPages(pages.filter((p) => p.isArchived), sort),
    [pages, sort]
  );

  const selectedPage = useMemo(
    () => pages.find((p) => p.id === selectedPageId) ?? null,
    [pages, selectedPageId]
  );

  const createPage = useCallback(
    (folderId: string | null = null) => {
      const now = new Date().toISOString();
      const firstBlock: Block = {
        id: crypto.randomUUID(),
        type: 'paragraph',
        content: '',
      };
      const newPage: Page = {
        id: crypto.randomUUID(),
        title: '',
        folderId,
        blocks: [firstBlock],
        isPinned: false,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
      };
      setPages((prev) => [newPage, ...prev]);
      setSelectedPageId(newPage.id);
      persistPage(newPage);
      return newPage;
    },
    [persistPage]
  );

  const updatePage = useCallback(
    (id: string, updater: Partial<Page> | ((prev: Page) => Page)) => {
      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      setPages((prev) =>
        prev.map((page) => {
          if (page.id !== id) return page;
          const next =
            typeof updater === 'function'
              ? { ...updater(page), updatedAt: now }
              : { ...page, ...updater, updatedAt: now };

          const last = lastPushRef.current;
          const coalesce =
            last &&
            last.pageId === id &&
            nowMs - last.time < 400 &&
            last.blockCount === next.blocks.length &&
            page.blocks.length === next.blocks.length;

          if (!coalesce) {
            setHistory((h) => ({
              past: { ...h.past, [id]: [...(h.past[id] || []).slice(-49), page] },
              future: { ...h.future, [id]: [] },
            }));
          } else {
            setHistory((h) => ({ ...h, future: { ...h.future, [id]: [] } }));
          }
          lastPushRef.current = { pageId: id, time: nowMs, blockCount: next.blocks.length };

          persistPage(next);
          return next;
        })
      );
    },
    [persistPage]
  );

  const undoPage = useCallback(
    (id: string) => {
      const stack = history.past[id];
      const current = pages.find((p) => p.id === id);
      if (!stack || stack.length === 0 || !current) return;
      const previous = stack[stack.length - 1];
      setHistory((h) => ({
        past: { ...h.past, [id]: stack.slice(0, -1) },
        future: { ...h.future, [id]: [...(h.future[id] || []), current] },
      }));
      setPages((prev) => prev.map((p) => (p.id === id ? previous : p)));
      persistPage(previous);
    },
    [history.past, pages, persistPage]
  );

  const redoPage = useCallback(
    (id: string) => {
      const stack = history.future[id];
      const current = pages.find((p) => p.id === id);
      if (!stack || stack.length === 0 || !current) return;
      const next = stack[stack.length - 1];
      setHistory((h) => ({
        past: { ...h.past, [id]: [...(h.past[id] || []), current] },
        future: { ...h.future, [id]: stack.slice(0, -1) },
      }));
      setPages((prev) => prev.map((p) => (p.id === id ? next : p)));
      persistPage(next);
    },
    [history.future, pages, persistPage]
  );

  const canUndo = Boolean(selectedPageId && (history.past[selectedPageId]?.length ?? 0) > 0);
  const canRedo = Boolean(selectedPageId && (history.future[selectedPageId]?.length ?? 0) > 0);

  const togglePin = useCallback(
    (id: string) => {
      updatePage(id, (p) => ({ ...p, isPinned: !p.isPinned }));
    },
    [updatePage]
  );

  const moveToTrash = useCallback(
    (id: string) => {
      updatePage(id, { isArchived: true, isPinned: false });
      if (selectedPageId === id) {
        const next = activePages.find((p) => p.id !== id);
        setSelectedPageId(next?.id ?? null);
      }
    },
    [activePages, selectedPageId, updatePage]
  );

  const restorePage = useCallback(
    (id: string) => {
      updatePage(id, { isArchived: false });
    },
    [updatePage]
  );

  const deletePagePermanently = useCallback(
    (id: string) => {
      setPages((prev) => prev.filter((p) => p.id !== id));
      if (selectedPageId === id) {
        setSelectedPageId(null);
      }
      void deletePageFromDb(id);
    },
    [selectedPageId]
  );

  const emptyTrash = useCallback(async () => {
    const trashIds = pages.filter((p) => p.isArchived).map((p) => p.id);
    setPages((prev) => prev.filter((p) => !p.isArchived));
    if (selectedPageId && trashIds.includes(selectedPageId)) {
      setSelectedPageId(null);
    }
    await Promise.all(trashIds.map((id) => deletePageFromDb(id)));
  }, [pages, selectedPageId]);

  const createFolder = useCallback(
    (name: string, parentId: string | null = null) => {
      const folder: Folder = {
        id: crypto.randomUUID(),
        name: name.trim() || 'Untitled Folder',
        parentId,
        isExpanded: true,
        createdAt: new Date().toISOString(),
      };
      setFolders((prev) => [...prev, folder]);
      void putFolder(folder);
      return folder;
    },
    []
  );

  const renameFolder = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setFolders((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const next = { ...f, name: trimmed };
        void putFolder(next);
        return next;
      })
    );
  }, []);

  const toggleFolderExpand = useCallback((id: string) => {
    setFolders((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const next = { ...f, isExpanded: !f.isExpanded };
        void putFolder(next);
        return next;
      })
    );
  }, []);

  const deleteFolder = useCallback(
    (id: string) => {
      const target = folders.find((f) => f.id === id);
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
    },
    [folders]
  );

  const saveFileAsset = useCallback(async (file: File): Promise<StoredAsset> => {
    const asset = await readFileAsAsset(file);
    await putAsset(asset);
    setAssetsById((prev) => ({ ...prev, [asset.id]: asset }));
    return asset;
  }, []);

  const restoreWorkspace = useCallback(async (backup: MemoriaBackup) => {
    await Promise.all([
      clearStore('pages'),
      clearStore('folders'),
      clearStore('assets'),
    ]);
    await Promise.all([
      ...backup.pages.map((p) => putPage(p)),
      ...backup.folders.map((f) => putFolder(f)),
      ...backup.assets.map((a) => putAsset(a)),
    ]);
    const assetMap: Record<string, StoredAsset> = {};
    for (const a of backup.assets) {
      assetMap[a.id] = a;
    }
    setPages(backup.pages);
    setFolders(backup.folders);
    setAssetsById(assetMap);
    const first = backup.pages.find((p) => !p.isArchived);
    setSelectedPageId(first?.id ?? null);
  }, []);

  return {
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
  };
}
