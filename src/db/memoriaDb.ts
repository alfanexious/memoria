import type { Folder, Page, PageVersion, StoredAsset } from '../types/memoria.ts';

const DB_NAME = 'memoria_db_v1';
const DB_VERSION = 2;

export type StoreName = 'pages' | 'folders' | 'assets' | 'versions';

let dbPromise: Promise<IDBDatabase> | null = null;

export function openMemoriaDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('pages')) {
        db.createObjectStore('pages', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('folders')) {
        db.createObjectStore('folders', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('assets')) {
        db.createObjectStore('assets', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('versions')) {
        db.createObjectStore('versions', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function runTx<T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openMemoriaDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = action(store);
    let result: T;
    req.onsuccess = () => {
      result = req.result;
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error ?? req.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export const getAllPages = () => runTx<Page[]>('pages', 'readonly', (s) => s.getAll());
export const putPage = (page: Page) => runTx('pages', 'readwrite', (s) => s.put(page));
export const deletePageFromDb = (id: string) => runTx('pages', 'readwrite', (s) => s.delete(id));

export const getAllFolders = () => runTx<Folder[]>('folders', 'readonly', (s) => s.getAll());
export const putFolder = (folder: Folder) => runTx('folders', 'readwrite', (s) => s.put(folder));
export const deleteFolderFromDb = (id: string) => runTx('folders', 'readwrite', (s) => s.delete(id));

export const getAllAssets = () => runTx<StoredAsset[]>('assets', 'readonly', (s) => s.getAll());
export const putAsset = (asset: StoredAsset) => runTx('assets', 'readwrite', (s) => s.put(asset));
export const deleteAssetFromDb = (id: string) => runTx('assets', 'readwrite', (s) => s.delete(id));

export const getAllVersions = () => runTx<PageVersion[]>('versions', 'readonly', (s) => s.getAll());
export const putVersion = (version: PageVersion) => runTx('versions', 'readwrite', (s) => s.put(version));
export const deleteVersionFromDb = (id: string) =>
  runTx('versions', 'readwrite', (s) => s.delete(id));

export async function clearStore(storeName: StoreName): Promise<void> {
  const db = await openMemoriaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getWorkspaceStats(): Promise<{
  pageCount: number;
  assetCount: number;
  estimatedBytes: number;
}> {
  const [pages, folders, assets] = await Promise.all([
    getAllPages(),
    getAllFolders(),
    getAllAssets(),
  ]);
  const textBytes = new Blob([JSON.stringify({ pages, folders })]).size;
  const assetBytes = assets.reduce((sum, a) => sum + (a.dataUrl?.length || a.size || 0), 0);
  return {
    pageCount: pages.length,
    assetCount: assets.length,
    estimatedBytes: textBytes + assetBytes,
  };
}
