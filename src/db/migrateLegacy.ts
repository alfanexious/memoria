import type { Block, Page } from '../types/memoria.ts';
import { getAllPages, putPage } from './memoriaDb.ts';

const LEGACY_STORAGE_KEY = 'bank_of_idea_v1';
const MIGRATED_KEY = 'memoria_migrated_v1';

interface LegacyIdea {
  id: string;
  title: string;
  content: string;
  isPinned?: boolean;
  isArchived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export function legacyContentToBlocks(content: string): Block[] {
  const lines = content.split(/\r?\n/);
  if (lines.length === 0 || (lines.length === 1 && !lines[0])) {
    return [{ id: crypto.randomUUID(), type: 'paragraph', content: '' }];
  }
  return lines.map((line) => ({
    id: crypto.randomUUID(),
    type: 'paragraph',
    content: line,
  }));
}

export function createWelcomePage(now = new Date().toISOString()): Page {
  return {
    id: crypto.randomUUID(),
    title: 'Welcome to Memoria',
    folderId: null,
    icon: '📓',
    blocks: [
      {
        id: crypto.randomUUID(),
        type: 'paragraph',
        content:
          'Memoria is your calm, offline-first notebook built around clean editorial typography and modular blocks.',
      },
      {
        id: crypto.randomUUID(),
        type: 'callout',
        content:
          'Type <b>/</b> on an empty block for commands, or use Markdown triggers like <code># </code>, <code>[] </code>, <code>- </code>, and <code>&gt; </code>.',
      },
      {
        id: crypto.randomUUID(),
        type: 'h2',
        content: 'What you can do offline',
      },
      {
        id: crypto.randomUUID(),
        type: 'todo',
        checked: true,
        content: 'Organize notes inside nested folders in the collapsible sidebar (Cmd/Ctrl + \\)',
      },
      {
        id: crypto.randomUUID(),
        type: 'todo',
        checked: false,
        content: 'Paste or drop images and attach PDFs/files directly into IndexedDB',
      },
      {
        id: crypto.randomUUID(),
        type: 'todo',
        checked: false,
        content: 'Export any page or full workspace as Markdown, HTML, TXT, PDF, or JSON',
      },
      {
        id: crypto.randomUUID(),
        type: 'divider',
        content: '',
      },
      {
        id: crypto.randomUUID(),
        type: 'quote',
        content: 'Select any text in a block to reveal the inline formatting bar.',
      },
    ],
    isPinned: true,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  };
}

export async function runInitialMigration(): Promise<Page[]> {
  const existingPages = await getAllPages();
  const alreadyMigrated = localStorage.getItem(MIGRATED_KEY) === '1';

  if (!alreadyMigrated) {
    try {
      const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        const legacyItems = JSON.parse(raw) as unknown;
        if (Array.isArray(legacyItems) && legacyItems.length > 0) {
          const existingIds = new Set(existingPages.map((p) => p.id));
          const now = new Date().toISOString();
          for (const item of legacyItems as LegacyIdea[]) {
            if (!item || typeof item !== 'object' || !item.id || existingIds.has(item.id)) {
              continue;
            }
            const page: Page = {
              id: item.id,
              title: typeof item.title === 'string' ? item.title : 'Untitled',
              folderId: null,
              blocks: legacyContentToBlocks(typeof item.content === 'string' ? item.content : ''),
              isPinned: Boolean(item.isPinned),
              isArchived: Boolean(item.isArchived),
              createdAt: item.createdAt || now,
              updatedAt: item.updatedAt || now,
            };
            await putPage(page);
            existingPages.push(page);
          }
        }
      }
      localStorage.setItem(MIGRATED_KEY, '1');
    } catch {
      // Do not block boot on malformed legacy data.
    }
  }

  if (existingPages.length === 0) {
    const welcome = createWelcomePage();
    await putPage(welcome);
    return [welcome];
  }

  return existingPages;
}
