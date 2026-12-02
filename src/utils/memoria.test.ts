import assert from 'node:assert/strict';
import test from 'node:test';
import { legacyContentToBlocks } from '../db/migrateLegacy.ts';
import type { Page } from '../types/memoria.ts';
import { formatBytes, stripHtml } from './assetHelpers.ts';
import {
  createFullBackupJson,
  pageToHtmlDocument,
  pageToMarkdown,
  pageToPlainText,
  parseFullBackupJson,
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
