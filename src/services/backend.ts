import type { Folder, Page } from '../types/memoria.ts';
import { pageToMarkdown } from '../utils/exporters.ts';

export interface BackendFolder {
  path: string;
  name: string;
  parentPath: string;
}

export interface BackendNote {
  id: string;
  title: string;
  folderPath: string;
  markdown: string;
  blocksJson: string;
  isPinned: boolean;
  fontFamily?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackendWorkspace {
  rootDir: string;
  folders: BackendFolder[];
  notes: BackendNote[];
  trashedIds: string[];
}

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

const CURATED_FONTS = [
  'Cormorant Garamond',
  'DM Serif Display',
  'Playfair Display',
  'Georgia',
  'Times New Roman',
  'Palatino',
  'Baskerville',
  'Inter',
  'Helvetica Neue',
  'SF Pro Text',
  'JetBrains Mono',
  'Menlo',
];

export function buildFolderPath(folderId: string | null, folders: Folder[]): string {
  const segments: string[] = [];
  let cursor = folders.find((f) => f.id === folderId);
  while (cursor) {
    segments.unshift(cursor.name.replace(/[/\\]/g, '-'));
    cursor = folders.find((f) => f.id === cursor?.parentId);
  }
  return segments.join('/');
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

async function tauriSafe<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!isTauri()) return null;
  try {
    return await tauriInvoke<T>(cmd, args);
  } catch (err) {
    console.warn(`[Memoria backend] ${cmd} failed:`, err);
    return null;
  }
}

export async function readWorkspaceFromBackend(): Promise<BackendWorkspace | null> {
  return tauriSafe<BackendWorkspace>('read_workspace');
}

export async function syncNoteToBackend(page: Page, folders: Folder[]): Promise<void> {
  await tauriSafe('write_note', {
    note: {
      id: page.id,
      title: page.title || 'Untitled',
      folderPath: buildFolderPath(page.folderId, folders),
      markdown: pageToMarkdown(page),
      blocksJson: JSON.stringify(page.blocks),
      isPinned: page.isPinned,
      fontFamily: page.fontFamily ?? null,
      createdAt: page.createdAt,
      updatedAt: page.updatedAt,
    },
  });
}

export async function createFolderOnBackend(folderPath: string): Promise<void> {
  await tauriSafe('create_folder', { folderPath });
}

export async function renameItemOnBackend(oldPath: string, newPath: string): Promise<void> {
  await tauriSafe('rename_item', { oldPath, newPath });
}

export async function trashItemOnBackend(id: string, folderPath?: string): Promise<void> {
  await tauriSafe('trash_item', { id, folderPath: folderPath ?? null });
}

export async function restoreItemOnBackend(
  id: string,
  folderPath?: string,
  targetFolder?: string
): Promise<void> {
  await tauriSafe('restore_item', {
    id,
    folderPath: folderPath ?? null,
    targetFolder: targetFolder ?? null,
  });
}

export async function permanentlyDeleteOnBackend(id: string): Promise<void> {
  await tauriSafe('permanently_delete_item', { id });
}

export async function listSystemFonts(): Promise<string[]> {
  if (isTauri()) {
    try {
      const fonts = await tauriInvoke<string[]>('list_system_fonts');
      if (fonts.length > 0) {
        return Array.from(new Set([...CURATED_FONTS.slice(0, 3), ...fonts]));
      }
    } catch {
      // fall through
    }
  }
  const w = window as Window & {
    queryLocalFonts?: () => Promise<Array<{ family: string }>>;
  };
  if (typeof w.queryLocalFonts === 'function') {
    try {
      const local = await w.queryLocalFonts();
      const names = Array.from(new Set(local.map((f) => f.family))).sort();
      if (names.length > 0) {
        return Array.from(new Set([...CURATED_FONTS.slice(0, 3), ...names]));
      }
    } catch {
      // permission not granted; fall back
    }
  }
  return CURATED_FONTS;
}

export async function listenWorkspaceChanges(onChange: () => void): Promise<() => void> {
  if (!isTauri()) return () => {};
  try {
    const { listen } = await import('@tauri-apps/api/event');
    return await listen('workspace-changed', onChange);
  } catch {
    return () => {};
  }
}

export async function shutdownApp(): Promise<void> {
  if (isTauri()) {
    await tauriInvoke('shutdown_dev_server');
    return;
  }
  await fetch('/__memoria/shutdown', { method: 'POST' });
}
