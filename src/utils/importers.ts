import type { Block } from '../types/memoria.ts';
import { escapeHtml } from './assetHelpers.ts';

export interface ParsedImport {
  title: string;
  blocks: Block[];
}

const INLINE_TAGS = new Set(['STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE', 'CODE', 'BR']);
const LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

function block(type: Block['type'], content: string): Block {
  return { id: crypto.randomUUID(), type, content };
}

function inlineMarkup(source: string): string {
  return escapeHtml(source)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function titleFromFile(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return base || 'Imported note';
}

const BASE_ORIGIN = typeof window !== 'undefined' ? window.location.href : 'http://localhost';

/** Serialize only allow-listed inline HTML; everything else becomes escaped text. */
export function sanitizeInlineHtml(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent ?? '');
  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as Element;
  const children = Array.from(el.childNodes).map(sanitizeInlineHtml).join('');
  if (el.tagName === 'A') {
    try {
      const url = new URL(el.getAttribute('href') ?? '', BASE_ORIGIN);
      if (!LINK_PROTOCOLS.has(url.protocol)) return children;
      return `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer">${children}</a>`;
    } catch {
      return children;
    }
  }
  if (!INLINE_TAGS.has(el.tagName)) return children;
  if (el.tagName === 'BR') return '<br />';
  if (el.tagName === 'CODE') return `<code>${children}</code>`;

  const tag = el.tagName === 'STRIKE' ? 's' : el.tagName.toLowerCase();
  return `<${tag}>${children}</${tag}>`;
}

/** Sanitize an HTML fragment to allow-listed inline tags (browser DOMParser + Node fallback). */
export function sanitizeHtmlString(raw: string): string {
  if (!raw) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    return Array.from(doc.body.childNodes).map(sanitizeInlineHtml).join('');
  }
  return raw
    .replace(/<(script|style|iframe|object|embed|svg|math)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(\/?)([a-z0-9-]+)([^>]*)>/gi, (_m, slash: string, rawTag: string, attrs: string) => {
      const upper = rawTag.toUpperCase();
      if (upper === 'A') {
        if (slash) return '</a>';
        const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const rawHref = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '';
        try {
          const url = new URL(rawHref, BASE_ORIGIN);
          if (LINK_PROTOCOLS.has(url.protocol)) {
            return `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer">`;
          }
        } catch {}
        return '<a>';
      }
      if (!INLINE_TAGS.has(upper)) return '';
      if (upper === 'BR') return slash ? '' : '<br />';
      const tag = upper === 'STRIKE' ? 's' : rawTag.toLowerCase();
      return `<${slash}${tag}>`;
    });
}

export function parseHtmlImport(html: string, fileName = ''): ParsedImport {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocks: Block[] = [];
  let title = '';

  const walk = (parent: Element) => {
    for (const node of Array.from(parent.childNodes)) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = (node.textContent ?? '').trim();
        if (text) blocks.push(block('paragraph', escapeHtml(text)));
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const el = node as Element;
      const tag = el.tagName;
      if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
        const content = sanitizeInlineHtml(el);
        if (tag === 'H1' && !title) {
          title = (el.textContent ?? '').trim();
          continue;
        }
        blocks.push(block(tag === 'H1' ? 'h1' : tag === 'H2' ? 'h2' : 'h3', content));
      } else if (tag === 'P') {
        const content = sanitizeInlineHtml(el);
        if (content.trim()) blocks.push(block('paragraph', content));
      } else if (tag === 'UL' || tag === 'OL') {
        for (const li of Array.from(el.children)) {
          if (li.tagName !== 'LI') continue;
          blocks.push(
            block(tag === 'UL' ? 'bullet_list' : 'numbered_list', sanitizeInlineHtml(li))
          );
        }
      } else if (tag === 'BLOCKQUOTE') {
        blocks.push(block('quote', sanitizeInlineHtml(el)));
      } else if (tag === 'PRE') {
        blocks.push(block('code', escapeHtml(el.textContent ?? '')));
      } else if (tag === 'HR') {
        blocks.push({ id: crypto.randomUUID(), type: 'divider', content: '' });
      } else if (['DIV', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER'].includes(tag)) {
        walk(el);
      } else {
        const content = sanitizeInlineHtml(el);
        if (content.trim()) blocks.push(block('paragraph', content));
      }
    }
  };

  if (doc.body) walk(doc.body);
  return { title: title || titleFromFile(fileName), blocks };
}

export function parseMarkdownImport(text: string, fileName = ''): ParsedImport {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let title = '';
  let codeLines: string[] | null = null;

  const flushCode = () => {
    if (codeLines) {
      blocks.push(block('code', escapeHtml(codeLines.join('\n'))));
      codeLines = null;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (codeLines) {
      if (trimmed.startsWith('```')) flushCode();
      else codeLines.push(line);
      continue;
    }
    if (trimmed.startsWith('```')) {
      codeLines = [];
      continue;
    }
    if (!trimmed) continue;
    if (trimmed === '---') {
      blocks.push({ id: crypto.randomUUID(), type: 'divider', content: '' });
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(trimmed);
    if (heading) {
      const level = heading[1].length;
      if (level === 1 && !title) {
        title = heading[2].trim();
        continue;
      }
      blocks.push(block(level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3', inlineMarkup(heading[2])));
      continue;
    }
    const todo = /^[-*]\s+\[([ xX])\]\s+(.*)$/.exec(trimmed);
    if (todo) {
      blocks.push({
        id: crypto.randomUUID(),
        type: 'todo',
        checked: todo[1].toLowerCase() === 'x',
        content: inlineMarkup(todo[2]),
      });
      continue;
    }
    const bullet = /^[-*+]\s+(.*)$/.exec(trimmed);
    if (bullet) {
      blocks.push(block('bullet_list', inlineMarkup(bullet[1])));
      continue;
    }
    const numbered = /^\d+[.)]\s+(.*)$/.exec(trimmed);
    if (numbered) {
      blocks.push(block('numbered_list', inlineMarkup(numbered[1])));
      continue;
    }
    const quote = /^>\s?(.*)$/.exec(trimmed);
    if (quote) {
      blocks.push(block('quote', inlineMarkup(quote[1])));
      continue;
    }
    blocks.push(block('paragraph', inlineMarkup(trimmed)));
  }
  flushCode();

  return { title: title || titleFromFile(fileName), blocks };
}

export function parsePlainTextImport(text: string, fileName = ''): ParsedImport {
  const blocks = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => block('paragraph', escapeHtml(line.trim())));
  return { title: titleFromFile(fileName), blocks };
}

export function parseTextImport(fileName: string, text: string): ParsedImport {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return parseHtmlImport(text, fileName);
  }
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return parseMarkdownImport(text, fileName);
  }
  return parsePlainTextImport(text, fileName);
}
