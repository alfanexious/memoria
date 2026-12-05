# Memoria 2.0.3 + Dune — Implementation Handoff

Handoff for another agent. Everything below is **already implemented** in the working tree
(branched from commit `92a4b8c`). Do not reimplement; verify and extend only if a requirement below is missing.

Source specs:
- `mdFile/update 2.0.3.md` (functional requirements)
- `mdFile/Dune_Update.md` (Dune palette, typography, component rules)

---

## 1. Automatic snapshots (version history)

**Files:** `src/utils/versions.ts` (new), `src/hooks/useWorkspace.ts`, `src/db/memoriaDb.ts`, `src/components/Modals/VersionHistoryModal.tsx`

- `src/utils/versions.ts`
  - `AUTO_SNAPSHOT_LIMIT = 50`
  - `pageSignature(page)` → `JSON.stringify([title, blocks])` (content hash used for dedupe)
  - `planAutoSnapshot(versions, page, limit = 50)` → `{ version, next, droppedIds } | null`
    - returns `null` when the note is empty (no title, no block text/asset)
    - returns `null` when `pageSignature(page)` equals the newest version for that page
    - otherwise builds a `PageVersion` (`crypto.randomUUID()`, `structuredClone(blocks)`, ISO `savedAt`), prepends it, keeps only the newest `limit` **per page**, and reports IDs to delete
- `useWorkspace.ts`
  - `createAutoSnapshot(page)` calls `planAutoSnapshot`, updates `versionsRef` + `versions` state, `putVersion`, and `deleteVersionFromDb` for `droppedIds`
  - `scheduleAutoSnapshot(page)` debounces 5 s from the last persist; if an edit burst has run ≥ 60 s (`editBurstStartRef`), it snapshots immediately and restarts the burst
  - `persistPage(page, folders, immediate = false)` debounces the IndexedDB write + backend sync by 350 ms, then calls `scheduleAutoSnapshot`
  - unmount effect flushes pending writes and clears snapshot timers
- `memoriaDb.ts` exports `deleteVersionFromDb(id)`
- `VersionHistoryModal.tsx` renders `formatTimestamp()` → `YYYY-MM-DD HH:mm:ss` (local time)

Manual "Save Snapshot" still exists and is independent.

**Invariants:** snapshots only after a successful debounced persist; no snapshot for unchanged content; max 50 rows per `pageId` in the `versions` store.

---

## 2. Move note to folder / Move to Main

**Files:** `src/components/Home/HomeView.tsx`, `src/components/Editor/DocumentOutlinePanel.tsx`, `src/App.tsx`

- Home card `•••` menu (`pageMenuId`, `pageMenuRef`):
  - "Move to Main" item shown only when `page.folderId` is set
  - folder list from `folders`, labels via `buildFolderPath(folder.id, folders)`
  - current folder highlighted with `bg-[var(--bg-active)]`
  - dropdown opens with `top-full mt-1`, closes on outside pointerdown / Escape
- In-note control: existing folder `<select>` in `DocumentOutlinePanel` (rendered by `PageEditor.tsx`), wired as `onChangeFolder={(folderId) => onUpdatePage({ folderId }, { forceSnapshot: true })}`
- `App.tsx` passes `onMovePageToFolder={(id, folderId) => updatePage(id, { folderId }, { forceSnapshot: true })}`

**Note:** `updatePage` treats `folderId` changes as structural and forces an undo snapshot.

---

## 3. File import

**Files:** `src/utils/importers.ts` (new), `src/App.tsx`, `src/components/Home/HomeView.tsx`, `src/components/Tabs/TopTabBar.tsx`

Entry points:
- Home toolbar **Import** button + hidden input (`importInputRef`), imports into `currentFolderId`
- Top-bar `•••` menu → **Import File…** + hidden input, imports to root (`folderId = null`)

`App.tsx`
```ts
handleImportFile(file: File, folderId: string | null)
```
- `.json` → `parseFullBackupJson` then `mergeWorkspace(backup)`; also applies `backup.settings` via `updateSettings`; toast `Merged N pages from backup`
- `.md` / `.markdown` / `.txt` / `.html` / `.htm` → `parseTextImport(file.name, text)` → `createPage(folderId, parsed.title, parsed.blocks)` (opens the new tab) + toast
- any failure → `Could not import that file`

`src/utils/importers.ts`
- `parseTextImport(fileName, text)` dispatches by extension
- `parseMarkdownImport` — `#`/`##`/`###`, `- [ ]`/`- [x]` todos, bullets, numbered lists, `>` quotes, fenced code, `---` divider, inline `**bold**`/`*italic*`/`` `code` ``; first H1 becomes title
- `parsePlainTextImport` — one escaped paragraph per non-empty line; title from filename (`-`/`_` → spaces)
- `parseHtmlImport` — walks `body` (`h1–h3`, `p`, `ul`/`ol`/`li`, `blockquote`, `pre`, `hr`, container tags, bare text nodes); first H1 becomes title
- `sanitizeInlineHtml(node)` — allowlist `STRONG/B/EM/I/U/S/STRIKE/CODE/BR`; `A` only with `http:`, `https:`, `mailto:` and forced `target="_blank" rel="noopener noreferrer"`; all other tags dropped but text kept and escaped; text nodes escaped via `escapeHtml`

**JSON merge semantics:** `mergeWorkspace` merges by `id` — backup pages/folders/assets overwrite same-id entries, others are kept. It does **not** clear stores (unlike `restoreWorkspace`). Tabs are left untouched.

---

## 4. Dune theme + font

**Files:** `src/index.css`, `index.html`, `src/types/memoria.ts`, `src/hooks/useSettings.ts`, `src/components/Settings/SettingsView.tsx`, `src/components/Tabs/TopTabBar.tsx`, `src/services/backend.ts`, `public/fonts/`

- `ThemeStyle = 'default' | 'dune'`; `AppSettings.themeStyle` defaults to `'default'`
- `useSettings` → `applyThemeToDom(theme, style)` sets:
  - `documentElement.classList.toggle('dark', theme === 'dark')`
  - `documentElement.dataset.theme = style`
  - `documentElement.dataset.mode = theme`
- `index.html` pre-paint script also sets `data-theme` / `data-mode` (prevents flash). No external font links.
- Settings → **Theme Style** (`Default | Dune`) next to the light/dark control
- `@font-face` for `"Dune Rise"` loads `/fonts/dune-rise.ttf`; `public/fonts/dune-rise.ttf` + `dune-rise-OFL.txt` (SIL OFL 1.1)
- Font tokens: `--font-dune-display`, `--font-dune-body`; Dune theme sets `--font-display: var(--font-dune-display)` and `--font-editorial: var(--font-dune-body)`
- `CURATED_FONTS` in `services/backend.ts` starts with `Dune Rise`, so it appears first in the editor font picker
- Token remap (existing app tokens, not renamed):

| Token | Day | Night |
|---|---|---|
| `--bg-canvas` | `#F4EDE0` | `#12100E` |
| `--bg-surface` | `#EDE3D2` | `#1A1714` |
| `--bg-subtle` | `#E5D8C2` | `#231F1A` |
| `--border-hairline` | `#D4C3A3` | `#302921` |
| `--text-primary` | `#8C6218` | `#E2B857` |
| `--text-secondary` | `#3A2E1B` | `#DFCFA6` |
| `--text-muted` | `#7A6644` | `#96835E` |
| `--accent-gold` | `#B58328` | `#C99A38` |
| `--accent-contrast` | `#FAF5EB` | `#12100E` |

Additional Dune rules in `index.css`:
- active tab: 2px `--accent-gold` underline (existing `[role="tab"][aria-selected]::after`, higher-specificity override)
- gold `:focus-visible` outline
- `.memoria-brand` letter-spacing `0.04em`; `.font-display` `0.01em`
- `.memoria-topbar` border removed (header blends with canvas)
- `.memoria-card:hover` border becomes gold
- print/PDF forced to white background + `#111` text, Georgia/serif

`TopTabBar.tsx`: header has `memoria-topbar`; Memoria home tab has `memoria-brand`.

---

## 5. Other fixes

- To-do checkbox already first-line aligned (`items-start`, `mt-1.5` on the checkbox) in `src/components/Editor/BlockItem.tsx`
- `BlockItem.tsx`: H1–H3 explicitly use `text-[var(--text-primary)]`; removed dead `font-editorial-mono` → `font-mono-code`

---

## 6. Verification (run these)

```bash
npx tsc --noEmit
npm test          # node --test src/utils/*.test.ts — 8 pass
npm run build     # tsc -b && vite build
```

Covered tests (`src/utils/memoria.test.ts`):
- markdown import block types/escaping
- plain-text import escaping + filename title
- snapshot dedupe + 50-per-page cap (`planAutoSnapshot`)

Manual checks:
1. Edit a note, stop typing ~5 s → History gains one snapshot; edit again without changing content in between → no duplicate.
2. Home card `•••` → move into a folder, reopen menu → "Move to Main" restores root.
3. Import `.md`, `.txt`, `.html`, `.json` from Home and from top-bar `•••`.
4. Settings → Dune; toggle light/dark → Arrakis Day/Night, Dune display font on brand/titles, gold tab underline.
5. DevTools Network → no requests to any external font/CDN host.

---

## 7. Known limits / caveats

- Dune Rise is bundled as `.ttf` (no woff2 tool available), licensed SIL OFL 1.1; fallback `Cinzel, Georgia, serif`.
- HTML sanitization is an allowlist over `DOMParser` output; it is not DOMPurify. It strips all attributes except a validated `href` and forces safe link rels.
- JSON import is id-based merge (newest wins per id); no three-way merge.
- Auto-snapshot timers are cleared on unmount; the final pending write is flushed but does not create an extra snapshot.
- Snapshot operations run on the main thread; `putVersion`/`deleteVersionFromDb` are fire-and-forget IndexedDB promises.
- `mdFile/Dune_Update.md` and `mdFile/update 2.0.3.md` are still untracked in git.

## 8. Changed / added files

Modified: `index.html`, `src/App.tsx`, `src/components/Editor/BlockItem.tsx`,
`src/components/Home/HomeView.tsx`, `src/components/Modals/VersionHistoryModal.tsx`,
`src/components/Settings/SettingsView.tsx`, `src/components/Tabs/TopTabBar.tsx`,
`src/db/memoriaDb.ts`, `src/hooks/useSettings.ts`, `src/hooks/useWorkspace.ts`,
`src/index.css`, `src/services/backend.ts`, `src/types/memoria.ts`,
`src/utils/memoria.test.ts`

Added: `src/utils/importers.ts`, `src/utils/versions.ts`,
`public/fonts/dune-rise.ttf`, `public/fonts/dune-rise-OFL.txt`
