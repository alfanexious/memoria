import assert from 'node:assert/strict';
import test from 'node:test';
import { legacyContentToBlocks } from '../db/migrateLegacy.ts';
import type { Page } from '../types/memoria.ts';
import { formatBytes, stripHtml } from './assetHelpers.ts';
import { parseMarkdownImport, parsePlainTextImport, sanitizeHtmlString } from './importers.ts';
import { findFlaggedWords } from './spellcheck.ts';
import { planAutoSnapshot } from './versions.ts';
import {
  createFullBackupJson,
  pageToHtmlDocument,
  pageToMarkdown,
  pageToPlainText,
  parseFullBackupJson,
  sanitizeFileName,
} from './exporters.ts';

const samplePage: Page = {
  id: 'p1',
  title: 'Architecture Notes',
  folderId: null,
  isPinned: false,
  isArchived: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  blocks: [
    { id: 'b1', type: 'h2', content: 'Overview' },
    { id: 'b2', type: 'paragraph', content: 'Hello <b>Memoria</b>' },
    { id: 'b3', type: 'todo', checked: true, content: 'Offline IndexedDB' },
    { id: 'b4', type: 'numbered_list', content: 'First' },
    { id: 'b5', type: 'numbered_list', content: 'Second' },
  ],
};

test('legacyContentToBlocks splits multi-line plain text into paragraph blocks', () => {
  const blocks = legacyContentToBlocks('Line one\nLine two');
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].type, 'paragraph');
  assert.equal(blocks[1].content, 'Line two');
});

test('pageToMarkdown and pageToPlainText serialize blocks cleanly', () => {
  const md = pageToMarkdown(samplePage);
  assert.match(md, /^# Architecture Notes/);
  assert.match(md, /## Overview/);
  assert.match(md, /Hello Memoria/);
  assert.match(md, /- \[x\] Offline IndexedDB/);
  assert.match(md, /1\. First\n\n2\. Second/);

  const txt = pageToPlainText(samplePage);
  assert.match(txt, /\[x\] Offline IndexedDB/);
});

test('pageToHtmlDocument outputs valid standalone HTML', () => {
  const html = pageToHtmlDocument(samplePage);
  assert.match(html, /<title>Architecture Notes<\/title>/);
  assert.match(html, /<h2>Overview<\/h2>/);
});

test('backup roundtrip preserves pages, folders, and assets', () => {
  const json = createFullBackupJson([samplePage], [], [], {
    theme: 'light',
    defaultFont: 'Cormorant Garamond',
    pageWidth: 'normal',
    autohideHeader: true,
    leftOutlineOpen: true,
    rightToolbarOpen: true,
    sort: { order: 'updated_desc', pinnedFirst: true },
  });
  const restored = parseFullBackupJson(json);
  assert.equal(restored.pages.length, 1);
  assert.equal(restored.pages[0].title, 'Architecture Notes');
});

test('formatBytes and stripHtml handle edge cases', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(stripHtml('a &amp; <b>b</b>'), 'a & b');
});

test('markdown import extracts title and block types', () => {
  const { title, blocks } = parseMarkdownImport(
    '# Trip\n\n- [x] Pack\n- One\n1. First\n```js\nconst a = 1;\n```\n<script>alert(1)</script>',
    'notes.md'
  );
  assert.equal(title, 'Trip');
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['todo', 'bullet_list', 'numbered_list', 'code', 'paragraph']
  );
  assert.equal(blocks[0].checked, true);
  assert.match(blocks[4].content, /&lt;script&gt;/);
});

test('plain text import escapes markup and falls back to filename title', () => {
  const { title, blocks } = parsePlainTextImport('<b>hi</b>', 'my-note.txt');
  assert.equal(title, 'my note');
  assert.equal(blocks[0].content, '&lt;b&gt;hi&lt;/b&gt;');
});

test('auto snapshots dedupe unchanged content and cap per-page history', () => {
  const page = { ...samplePage, blocks: [...samplePage.blocks] };
  const first = planAutoSnapshot([], page);
  assert.ok(first);

  const unchanged = planAutoSnapshot(first.next, page);
  assert.equal(unchanged, null);

  const many = Array.from({ length: 60 }, (_, i) => ({
    id: `v${i}`,
    pageId: page.id,
    title: `Old ${i}`,
    blocks: [],
    savedAt: new Date(2026, 0, 1, 0, i).toISOString(),
  }));
  const changed = planAutoSnapshot(many, { ...page, title: 'New title' });
  assert.ok(changed);
  const kept = changed.next.filter((v) => v.pageId === page.id);
  assert.equal(kept.length, 50);
  assert.equal(changed.droppedIds.length, 11);
});

test('spellcheck avoids false positives on valid English or Indonesian text', () => {
  const empty = new Set<string>();
  assert.deepEqual(findFlaggedWords('tema karakter : pendekar with his Ai', empty), []);
  const flagged = findFlaggedWords('teh recieve refrence', empty);
  assert.deepEqual(
    flagged.map((f) => [f.word, f.suggestions]),
    [
      ['teh', ['the']],
      ['recieve', ['receive']],
      ['refrence', ['reference']],
    ]
  );
});

test('sanitizeFileName cleans forbidden characters and duplicate extensions', () => {
  assert.equal(sanitizeFileName('my/note: 1?', 'page'), 'my-note- 1');
  assert.equal(sanitizeFileName('report.md', 'page', '.md'), 'report');
  assert.equal(sanitizeFileName('  ...  ', 'page'), 'page');
});

test('sanitizeHtmlString strips scripts, event handlers, and unsafe links', () => {
  const dirty = '<p>Hi <strong>there</strong><script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:alert(3)" onclick="x()">bad</a></p>';
  const clean = sanitizeHtmlString(dirty);
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('onerror'));
  assert.ok(!clean.includes('javascript:'));
  assert.ok(clean.includes('<strong>there</strong>'));
});

test('pageToHtmlDocument and parseFullBackupJson sanitize dangerous block HTML', () => {
  const maliciousPage: Page = {
    id: 'xss-1',
    title: '<img src=x onerror=alert(1)>',
    folderId: null,
    blocks: [
      { id: 'b1', type: 'paragraph', content: 'Hello <script>evil()</script><em>world</em>' },
    ],
    isPinned: false,
    isArchived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  const html = pageToHtmlDocument(maliciousPage);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('<em>world</em>'));

  const backup = parseFullBackupJson(createFullBackupJson([maliciousPage], [], []));
  assert.ok(!backup.pages[0].blocks[0].content.includes('<script>'));
});
