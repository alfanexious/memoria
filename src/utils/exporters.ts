import type { AppSettings, Block, Folder, Page, StoredAsset } from '../types/memoria.ts';
import { escapeHtml, formatBytes, stripHtml } from './assetHelpers.ts';
import { sanitizeHtmlString } from './importers.ts';

export interface MemoriaBackup {
  version: 1;
  exportedAt: string;
  pages: Page[];
  folders: Folder[];
  assets: StoredAsset[];
  settings?: Partial<AppSettings>;
}

function blockToMarkdown(block: Block, numberedIndex: { value: number }): string {
  const text = stripHtml(block.content).trim();
  if (block.type !== 'numbered_list') {
    numberedIndex.value = 0;
  }
  switch (block.type) {
    case 'h1':
      return `# ${text}`;
    case 'h2':
      return `## ${text}`;
    case 'h3':
      return `### ${text}`;
    case 'bullet_list':
      return `- ${text}`;
    case 'numbered_list':
      numberedIndex.value += 1;
      return `${numberedIndex.value}. ${text}`;
    case 'todo':
      return `- [${block.checked ? 'x' : ' '}] ${text}`;
    case 'toggle': {
      const details = stripHtml(block.details || '').trim();
      return details ? `<details>\n<summary>${text}</summary>\n\n${details}\n</details>` : `▸ ${text}`;
    }
    case 'quote':
      return `> ${text}`;
    case 'callout':
      return `> **Note:** ${text}`;
    case 'code':
      return `\`\`\`${block.language || ''}\n${stripHtml(block.content)}\n\`\`\``;
    case 'divider':
      return '---';
    case 'image':
      return `![${block.fileName || 'Image'}](${block.assetId ? `asset://${block.assetId}` : ''})`;
    case 'file':
      return `[Attachment: ${block.fileName || 'File'} (${formatBytes(block.fileSize || 0)})]`;
    case 'page_link':
      return `[[${text || 'Sub-page'}]]`;
    default:
      return text;
  }
}

export function pageToMarkdown(page: Page): string {
  const title = page.title.trim() || 'Untitled';
  const numberedIndex = { value: 0 };
  const body = page.blocks
    .map((b) => blockToMarkdown(b, numberedIndex))
    .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n\n');
  return body ? `# ${title}\n\n${body}` : `# ${title}`;
}

export function pageToPlainText(page: Page): string {
  const title = page.title.trim() || 'Untitled';
  const body = page.blocks
    .map((b) => {
      if (b.type === 'divider') return '----------------';
      if (b.type === 'todo') return `[${b.checked ? 'x' : ' '}] ${stripHtml(b.content)}`;
      if (b.type === 'file') return `File: ${b.fileName || 'Attachment'}`;
      if (b.type === 'image') return `[Image: ${b.fileName || 'Image'}]`;
      if (b.type === 'page_link') return `[[${stripHtml(b.content) || 'Sub-page'}]]`;
      const main = stripHtml(b.content);
      return b.type === 'toggle' && b.details ? `${main}\n  ${stripHtml(b.details)}` : main;
    })
    .filter(Boolean)
    .join('\n\n');
  return body ? `${title}\n${'='.repeat(Math.min(title.length, 40))}\n\n${body}` : title;
}

export function pageToHtmlDocument(
  page: Page,
  assetsById: Record<string, StoredAsset> = {}
): string {
  const title = escapeHtml(page.title.trim() || 'Untitled');
  const body = page.blocks
    .map((b) => {
      const content = sanitizeHtmlString(b.content || '');
      switch (b.type) {
        case 'h1':
          return `<h1>${content}</h1>`;
        case 'h2':
          return `<h2>${content}</h2>`;
        case 'h3':
          return `<h3>${content}</h3>`;
        case 'bullet_list':
          return `<ul><li>${content}</li></ul>`;
        case 'numbered_list':
          return `<ol><li>${content}</li></ol>`;
        case 'todo':
          return `<div class="todo"><input type="checkbox" ${b.checked ? 'checked' : ''} disabled /> <span class="${b.checked ? 'done' : ''}">${content}</span></div>`;
        case 'toggle':
          return `<details${b.collapsed ? '' : ' open'}><summary>${content}</summary><p>${sanitizeHtmlString(b.details || '')}</p></details>`;
        case 'quote':
          return `<blockquote>${content}</blockquote>`;
        case 'callout':
          return `<div class="callout">${content}</div>`;
        case 'code':
          return `<pre><code>${escapeHtml(stripHtml(b.content || ''))}</code></pre>`;
        case 'divider':
          return '<hr />';
        case 'image': {
          const asset = b.assetId ? assetsById[b.assetId] : undefined;
          const rawSrc = asset?.dataUrl || '';
          const safeSrc = /^data:image\/(png|jpe?g|gif|webp);base64,|blob:/i.test(rawSrc) ? escapeHtml(rawSrc) : '';
          const alt = escapeHtml(b.fileName || 'Image');
          return safeSrc
            ? `<figure><img src="${safeSrc}" alt="${alt}" />${b.fileName ? `<figcaption>${alt}</figcaption>` : ''}</figure>`
            : '';
        }
        case 'file':
          return `<div class="file-card">📎 ${escapeHtml(b.fileName || 'Attachment')} (${formatBytes(b.fileSize || 0)})</div>`;
        case 'page_link':
          return `<p class="page-link">📄 ${escapeHtml(stripHtml(b.content || '') || 'Sub-page')}</p>`;
        default:
          return `<p>${content}</p>`;
      }
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; max-width: 720px; margin: 3rem auto; padding: 0 1.5rem; color: #37352f; line-height: 1.7; }
  h1, h2, h3 { line-height: 1.3; margin-top: 1.5em; }
  blockquote { border-left: 3px solid #d4d3cf; margin: 1em 0; padding-left: 1em; color: #555; }
  .callout { background: #f3f3f1; padding: 0.9rem 1rem; border-radius: 6px; margin: 1em 0; }
  pre { background: #f6f6f4; padding: 1rem; border-radius: 6px; overflow-x: auto; font-family: ui-monospace, monospace; font-size: 0.9em; }
  hr { border: none; border-top: 1px solid #ecece9; margin: 1.5em 0; }
  img { max-width: 100%; border-radius: 4px; }
  .todo .done { text-decoration: line-through; color: #9a9994; }
  .file-card { border: 1px solid #ecece9; padding: 0.65rem 0.9rem; border-radius: 6px; font-family: sans-serif; font-size: 0.9rem; }
</style>
</head>
<body>
<h1>${title}</h1>
${body}
</body>
</html>`;
}

export function createFullBackupJson(
  pages: Page[],
  folders: Folder[],
  assets: StoredAsset[],
  settings: AppSettings
): string {
  const payload: MemoriaBackup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    pages,
    folders,
    assets,
    settings,
  };
  return JSON.stringify(payload, null, 2);
}

function sanitizeBackupPage(raw: unknown): Page | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<Page>;
  if (typeof p.id !== 'string' || !p.id.trim()) return null;
  const blocks: Block[] = Array.isArray(p.blocks)
    ? p.blocks
        .filter((b): b is Block => Boolean(b && typeof b === 'object' && typeof b.id === 'string' && typeof b.type === 'string'))
        .map((b) => ({
          ...b,
          content: b.type === 'code' ? String(b.content ?? '') : sanitizeHtmlString(String(b.content ?? '')),
          ...(b.details !== undefined ? { details: sanitizeHtmlString(String(b.details)) } : {}),
        }))
    : [];
  const now = new Date().toISOString();
  return {
    ...p,
    id: p.id,
    title: typeof p.title === 'string' ? p.title : '',
    folderId: typeof p.folderId === 'string' ? p.folderId : null,
    isPinned: Boolean(p.isPinned),
    isArchived: Boolean(p.isArchived),
    blocks,
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : now,
    updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : now,
  };
}

export function parseFullBackupJson(rawText: string): MemoriaBackup {
  const parsed: unknown = JSON.parse(rawText);
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const obj = parsed as Partial<MemoriaBackup>;
    if (!Array.isArray(obj.pages)) {
      throw new Error('Backup file is missing a valid pages array.');
    }
    return {
      version: 1,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      pages: obj.pages.map(sanitizeBackupPage).filter((p): p is Page => p !== null),
      folders: Array.isArray(obj.folders)
        ? obj.folders.filter((f): f is Folder => Boolean(f && typeof f === 'object' && typeof f.id === 'string'))
        : [],
      assets: Array.isArray(obj.assets)
        ? obj.assets.filter((a): a is StoredAsset => Boolean(a && typeof a === 'object' && typeof a.id === 'string' && typeof a.dataUrl === 'string'))
        : [],
      settings: obj.settings,
    };
  }
  throw new Error('Invalid Memoria backup file format.');
}

export function sanitizeFileName(raw: string, fallback: string, ext?: string): string {
  let cleaned = raw.trim();
  if (ext && cleaned.toLowerCase().endsWith(ext.toLowerCase())) {
    cleaned = cleaned.slice(0, -ext.length);
  }
  cleaned = cleaned
    .replace(/[/\\:*?"<>|]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[.\s-]+|[.\s-]+$/g, '');
  return cleaned || fallback;
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
