# Update Plan: Bank of Idea → **Memoria** (Offline Notion Workspace)

## 1. Executive Summary & Rebrand
Transform **Bank of Idea** (`bankIdeaNote`) into **Memoria**—a fast, offline-first, block-based workspace inspired by **Notion's** core architecture and editorial minimalism.

### Key Shifts in This Update
1. **Brand Identity:** Rename all titles, headers, browser `<title>`, and storage namespaces to **Memoria** (while automatically migrating existing notes from `bank_of_idea_v1` so zero data is lost).
2. **Design Philosophy ("Non-AI Slop UI"):** Eliminate generic AI-generated card clutter, bright orange pill buttons, and heavy borders. Adopt Notion's calm, hairline-bordered, typographically driven interface featuring a **Serif** editorial font as the signature writing typeface.
3. **Storage Engine Upgrade (`localStorage` → `IndexedDB`):** Because Memoria supports inline images and document attachments, migrate persistence to **IndexedDB** (supporting hundreds of megabytes offline without hitting the 5MB `localStorage` quota limit).

---

## 2. Reverse-Engineered Notion Core Features (Offline)

To authentically replicate Notion offline, replace the single plain-text `<textarea>` with a modular **Block-Based Document Engine**:

### A. Block Architecture (`src/types/memoria.ts`)
Every page consists of an ordered array of typed blocks:
* `paragraph` — Standard body text
* `h1`, `h2`, `h3` — Section headings with distinct typographic hierarchy
* `bullet_list` & `numbered_list` — Indented list blocks
* `todo` — Interactive checkboxes (`checked: boolean`) with strikethrough styling on completion
* `toggle` — Collapsible accordion block with nested body text
* `quote` — Left-bordered editorial blockquote
* `callout` — Subtle tinted container with an icon for highlighting key thoughts
* `code` — Monospace code block with language label and one-click copy
* `divider` — Crisp `1px` horizontal rule
* `image` — Embedded offline image (stored in IndexedDB) with optional caption and width alignment (`standard` / `wide`)
* `file` — Embedded document attachment card (PDF, DOCX, TXT, ZIP, etc.) displaying filename, file type badge, file size, and instant download/preview

### B. Slash Commands (`/`) & Markdown Auto-Formatting
* **Slash Menu (`/`):** Typing `/` on an empty line (or clicking the `+` gutter button) opens a keyboard-navigable floating command menu to insert Headings (`H1–H3`), To-do lists, Bullets, Callouts, Code, Toggles, Dividers, Images, or File Attachments.
* **Instant Markdown Triggers:** Typing shortcuts at the start of a block converts it automatically on `Space`:
  * `# ` → Heading 1 | `## ` → Heading 2 | `### ` → Heading 3
  * `- ` or `* ` → Bullet List | `1. ` → Numbered List
  * `[] ` → To-do Checkbox | `> ` → Quote | `---` → Divider
* **Floating Inline Selection Toolbar:** Highlighting text reveals a clean Notion-style floating popover for **Bold** (`Cmd/Ctrl+B`), *Italic* (`Cmd/Ctrl+I`), <u>Underline</u> (`Cmd/Ctrl+U`), ~~Strikethrough~~, `Inline Code`, and subtle text highlight.
* **Block Gutter Controls:** Hovering any block reveals `+` (insert block below) and `⋮⋮` (drag handle to reorder blocks or delete/duplicate block).

### C. Page Header & Breadcrumbs
* **Top Breadcrumb Bar:** Displays `Workspace / Folder Name / Sub-folder / Page Title` for effortless hierarchical navigation.
* **Optional Page Icon & Cover:** Subtle hover buttons above the page title (`Add icon`, `Add cover`) allowing minimal monochrome icons or muted editorial cover banners.
* **Page Options Menu (`•••`):** Toggle **Full Width** vs. **Standard Editorial Width**, switch page font (`Serif` / `Sans` / `Mono`), view word/block stats, or export.

---

## 3. Complete Feature Checklist (From Your Spec + Missing Essentials)

### Functional Requirements
- [x] **1. Folders & Nested Hierarchy:**
  - Create folders and nested sub-folders/pages in the sidebar tree.
  - Collapsible folder chevrons (`▸` / `▾`), folder page counts, and quick `+` button on folder hover to create a note inside that folder.
  - Ability to move any page into a folder (or back to root) via a clean dropdown or drag-and-drop.
- [x] **2. Offline Notion Editor (Titles, Headers & Blocks):**
  - Full block-based editor with `H1`, `H2`, `H3`, lists, checkboxes, callouts, quotes, code blocks, and `/` slash commands.
- [x] **3. Add Images (100% Offline):**
  - Support **Paste (`Cmd/Ctrl+V`)**, **Drag-and-Drop** directly onto the editor, or `/image` file picker.
  - Store binary blobs/data URLs in **IndexedDB** (`assets` object store) so images render instantaneously offline and survive page reloads.
- [x] **4. Attach Documents (100% Offline):**
  - Support `/file` or toolbar attachment button to embed PDFs, Word docs, spreadsheets, text files, or archives.
  - Renders a clean, bordered Notion-style attachment card showing filename, extension icon, formatted size (e.g., `1.4 MB`), and **Download / Open** action.
- [x] **5. Sort List Function:**
  - Add a **Sort (`⇅`)** dropdown control at the top of the sidebar page list with options:
    - `Last Edited (Newest first)`
    - `Last Edited (Oldest first)`
    - `Created Date (Newest first)`
    - `Title (A → Z)`
    - `Title (Z → A)`
    - `Pinned First` toggle
- [x] **6. Dedicated Settings Page / Modal:**
  - Accessible from the sidebar footer (`Settings`). Includes:
    - **Typography:** Default font family selector (**Serif** [Default], **Sans-Serif**, **Monospace**) and base font size (`Small`, `Normal`, `Large`).
    - **Appearance:** Theme selector (`Light`, `Warm Paper`, `Dark`) and default page width (`Editorial 720px` vs. `Full Width`).
    - **Storage & Data Management:** Real-time IndexedDB storage usage meter (e.g., `"2.4 MB used • 14 Pages • 3 Attachments"`), full workspace backup export, backup restore, and "Empty Trash".
    - **Keyboard Shortcuts Guide:** Quick reference table for shortcuts and `/` commands.
- [x] **7. Multi-Format File Save / Export:**
  - Replace the basic bottom `.md` / `.json` links with a clean **"Export / Save As"** dialog supporting:
    - **Markdown (`.md`)** — Cleanly serialized headings, lists, checkboxes (`- [ ]`), and quotes.
    - **HTML (`.html`)** — Self-contained, styled single-file HTML document ready to open in any browser.
    - **Plain Text (`.txt`)** — Clean stripped text format.
    - **PDF (`.pdf`)** — Dedicated `@media print` stylesheet that hides sidebar/chrome and triggers crisp native PDF export.
    - **Memoria Full Backup (`.json`)** — Complete workspace snapshot (folders, pages, blocks, settings, and serialized attachments) for portable offline backup and re-import.

### Non-Functional & UI/UX Requirements ("Non-AI Slop UI")
- [x] **1. Brand Rename to "Memoria":**
  - Update sidebar header, `<title>Memoria</title>`, export filenames (`memoria-backup-YYYY-MM-DD.json`), and welcome page.
- [x] **2. Typography — Serif Default:**
  - Load clean editorial Google Fonts (`Newsreader` or `Lora` paired with `Inter` for UI chrome and `JetBrains Mono` for code) with graceful system Serif fallbacks (`Georgia, 'Times New Roman', serif`).
  - Default document titles and body text to **Serif** for a timeless, literary notebook feel.
- [x] **3. Non-AI Slop Aesthetic:**
  - **No** rounded bubbly cards in the sidebar, **no** orange gradient buttons, **no** decorative AI sparkles or unnecessary drop shadows.
  - **Sidebar palette:** Notion-inspired `#FBFBFA` (Light) / `#191919` (Dark) with flat `28px`-tall rows, subtle `rgba(55, 53, 47, 0.06)` hover fills, crisp `1px solid #ECECE9` structural dividers, and monochrome `1.5px` stroke icons (`lucide-react`).
  - **Editor canvas:** Pure `#FFFFFF` (Light) / `#1F1F1F` (Dark) with generous whitespace, calm focus states, and unobtrusive controls that fade in only on hover.
- [x] **4. Collapsible Dashboard (Open & Close Sidebar):**
  - Add a sleek sidebar toggle button (`PanelLeftClose` / `PanelLeftOpen`) in the top-left of both the sidebar and editor breadcrumb bar.
  - Support keyboard shortcut **`Cmd/Ctrl + \`** to smoothly collapse or expand the sidebar dashboard for distraction-free writing.
  - Persist sidebar open/closed state in user settings.

---

## 4. Updated Data & Storage Architecture (`IndexedDB`)

Create `src/db/memoriaDb.ts` using native IndexedDB (or `idb` package) with three object stores:

```typescript
export type BlockType =
  | 'paragraph'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'bullet_list'
  | 'numbered_list'
  | 'todo'
  | 'toggle'
  | 'quote'
  | 'callout'
  | 'code'
  | 'divider'
  | 'image'
  | 'file';

export interface Block {
  id: string;
  type: BlockType;
  content: string;        // HTML/inline formatted text
  checked?: boolean;      // For 'todo'
  collapsed?: boolean;    // For 'toggle'
  details?: string;       // Inner content for 'toggle'
  language?: string;      // For 'code'
  assetId?: string;       // Reference to IndexedDB 'assets' store (for 'image' & 'file')
  fileName?: string;      // Display name for 'file' or caption for 'image'
  fileSize?: number;      // Bytes
  mimeType?: string;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
  isExpanded: boolean;
  createdAt: string;
}

export interface Page {
  id: string;
  title: string;
  folderId: string | null;
  icon?: string;
  coverUrl?: string;
  blocks: Block[];
  isPinned: boolean;
  isArchived: boolean;
  fontStyle?: 'serif' | 'sans' | 'mono';
  fullWidth?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredAsset {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;        // Stored cleanly in IndexedDB
  createdAt: string;
}
```

### Automatic Migration Rule
On first boot of **Memoria**, check `localStorage.getItem('bank_of_idea_v1')`. If existing notes are found, automatically convert each note's `title` and `content` (splitting paragraphs by `\n`) into a `Page` with `paragraph` blocks inside IndexedDB, then mark migration complete.

---

## 5. Updated Directory Structure

```text
memoria/
├── index.html                      # Title: "Memoria" + Google Fonts (Newsreader, Inter, JetBrains Mono)
├── package.json
├── update_memoria.md               # This specification
└── src/
    ├── main.tsx
    ├── App.tsx                     # Collapsible Dashboard + Editor + Settings router
    ├── index.css                   # Serif typography rules, Notion hairline styles, @media print PDF styles
    ├── types/
    │   └── memoria.ts              # Page, Folder, Block, StoredAsset, Settings types
    ├── db/
    │   ├── memoriaDb.ts            # IndexedDB wrapper (pages, folders, assets)
    │   └── migrateLegacy.ts        # One-time migration from bank_of_idea_v1 localStorage
    ├── hooks/
    │   ├── useWorkspace.ts         # CRUD for folders, pages, blocks, sorting & search
    │   └── useSettings.ts          # Theme, Serif/Sans/Mono font, sidebar state, page width
    ├── utils/
    │   ├── exporters.ts            # Export to .md, .html, .txt, .pdf (print), and full .json backup
    │   └── assetHelpers.ts         # Image/document file reader, size formatter, paste/drop handlers
    └── components/
        ├── Sidebar/
        │   ├── DashboardSidebar.tsx # Collapsible Notion sidebar, search trigger, sort control, folder tree
        │   ├── FolderTree.tsx       # Recursive folders + nested pages + inline "+ New" actions
        │   └── SortMenu.tsx         # Sort dropdown (Updated, Created, A-Z, Z-A)
        ├── Editor/
        │   ├── PageEditor.tsx       # Breadcrumbs, cover/icon header, page width & font overrides
        │   ├── BlockItem.tsx        # Renders H1-H3, lists, todos, toggles, callouts, images, file cards
        │   ├── SlashMenu.tsx        # Floating "/" command palette
        │   └── SelectionToolbar.tsx # Floating inline text formatting bar (Bold, Italic, Code, etc.)
        ├── Settings/
        │   └── SettingsView.tsx     # Dedicated Settings page (Font, Theme, Storage stats, Backup/Restore)
        ├── Modals/
        │   ├── CommandPalette.tsx   # Cmd/Ctrl+K instant search & quick actions
        │   └── ExportModal.tsx      # Multi-format save modal (.md, .html, .txt, .pdf, .json)
        └── Toast.tsx
```

---

## 6. Phased Execution Instructions for Antigravity

### Phase 1: Storage, Migration & Rebrand
1. Update `index.html` title to **Memoria** and load `Newsreader` (Serif), `Inter` (Sans), and `JetBrains Mono` fonts.
2. Implement `src/db/memoriaDb.ts` (IndexedDB) and `src/db/migrateLegacy.ts` to preserve existing notes from `bank_of_idea_v1`.
3. Create `useSettings.ts` defaulting typography to `'serif'`.

### Phase 2: Clean "Non-AI Slop" Dashboard & Folder Tree
1. Redesign the left sidebar into a flat, hairline-bordered Notion-style workspace (`#FBFBFA` light / `#191919` dark).
2. Implement **Open / Close Dashboard** toggle button + `Cmd/Ctrl + \` keyboard shortcut.
3. Build `FolderTree.tsx` supporting folder creation, nested folders, creating pages inside folders, and moving pages between folders.
4. Add `SortMenu.tsx` allowing instant sorting by Last Edited, Created Date, or Alphabetical (`A–Z` / `Z–A`).

### Phase 3: Offline Notion Block Editor, Images & Attachments
1. Build `PageEditor.tsx` and `BlockItem.tsx` supporting `paragraph`, `h1`, `h2`, `h3`, `bullet_list`, `numbered_list`, `todo`, `toggle`, `quote`, `callout`, `code`, `divider`, `image`, and `file`.
2. Implement the `/` **Slash Command Menu**, Markdown space triggers (`# `, `[] `, `- `, `> `), block drag-reordering (`⋮⋮`), and inline text formatting popover.
3. Wire up offline **Image Upload / Paste / Drag-and-Drop** and **Document Attachment** cards stored in IndexedDB.

### Phase 4: Settings Page & Multi-Format Export
1. Build `SettingsView.tsx` with font switcher (Serif / Sans / Mono), theme switcher, storage usage indicator, and backup/restore controls.
2. Build `ExportModal.tsx` and `exporters.ts` supporting `.md`, `.html`, `.txt`, `.pdf` (clean print view), and `.json` workspace backups.

---

## 7. Browser Verification Checklist
- [ ] **Migration & Rebrand:** App displays **Memoria**, defaults to a crisp **Serif** font, and preserves previously created notes.
- [ ] **Collapsible Dashboard:** Clicking the sidebar toggle or pressing `Cmd/Ctrl + \` smoothly hides and reveals the sidebar.
- [ ] **Folders & Sorting:** Creating a folder, adding notes inside it, and changing the sort order updates the sidebar immediately.
- [ ] **Notion Block Editing:** Typing `/` opens the block menu; `# ` creates a heading; `[] ` creates a working checkbox; selecting text shows the formatting toolbar.
- [ ] **Offline Images & Documents:** Pasting/uploading an image and attaching a PDF persist across a full browser refresh via IndexedDB.
- [ ] **Settings & Multi-Format Export:** Opening Settings allows switching fonts/themes and viewing storage usage; Export saves valid `.md`, `.html`, `.txt`, `.pdf`, and `.json` files.