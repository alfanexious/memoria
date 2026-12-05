import type { Page, PageVersion } from '../types/memoria.ts';

export const AUTO_SNAPSHOT_LIMIT = 50;

export function pageSignature(page: Pick<Page, 'title' | 'blocks'>): string {
  return JSON.stringify([page.title, page.blocks]);
}

export interface AutoSnapshotPlan {
  version: PageVersion;
  next: PageVersion[];
  droppedIds: string[];
}

export function planAutoSnapshot(
  versions: PageVersion[],
  page: Page,
  limit = AUTO_SNAPSHOT_LIMIT
): AutoSnapshotPlan | null {
  const hasContent =
    page.title.trim().length > 0 || page.blocks.some((b) => b.content.trim() || b.assetId);
  if (!hasContent) return null;

  const pageVersions = versions
    .filter((v) => v.pageId === page.id)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  const newest = pageVersions[0];
  const signature = pageSignature(page);
  if (newest && pageSignature(newest) === signature) return null;

  const version: PageVersion = {
    id: crypto.randomUUID(),
    pageId: page.id,
    title: page.title || 'Untitled',
    blocks: structuredClone(page.blocks),
    savedAt: new Date().toISOString(),
  };
  const all = [version, ...versions];
  const keptIds = new Set(
    all
      .filter((v) => v.pageId === page.id)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      .slice(0, limit)
      .map((v) => v.id)
  );
  const droppedIds = all
    .filter((v) => v.pageId === page.id && !keptIds.has(v.id))
    .map((v) => v.id);

  return {
    version,
    next: all.filter((v) => v.pageId !== page.id || keptIds.has(v.id)),
    droppedIds,
  };
}
