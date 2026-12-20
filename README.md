# Memoria

Memoria is an offline-first, editorial workspace for notes, documents, and personal knowledge management. It combines a browser-style tab workflow, a frameless three-column writing canvas, local IndexedDB persistence, and an optional Tauri v2 Rust backend for direct filesystem sync in `~/Documents/Memoria`.

## Features

* **Offline-First Storage & Tauri Filesystem Sync:**
  * Stores pages, folders, version snapshots, and binary assets locally in IndexedDB with debounced writes (`350ms`), persistent storage requests, and startup orphan-asset cleanup.
  * When running via Tauri, reads and writes Markdown notes (`.md` with metadata) directly to `~/Documents/Memoria` and watches external filesystem edits.
  * Bundles self-hosted fonts (`DM Serif Display`, `Cormorant Garamond`, `Inter`, `JetBrains Mono`, and `Dune Rise`) in `public/fonts/` with zero external network requests.
* **Themes & Dynamic App Icon:**
  * Supports **Default** (Light/Dark) and **Dune** (Arrakis Day / Night) visual themes configured in Settings.
  * Automatically switches the browser favicon between the Figma Default icon (`public/icon.svg`) and Dune icon (`public/icon-dune.svg`) on initial boot and live theme changes.
* **Browser-Style Tabs & Autohide Header:**
  * Pinned **Memoria** home tab alongside drag-and-drop reorderable, closable note tabs (`Cmd/Ctrl + W` to close, `Cmd/Ctrl + Shift + T` to reopen, `Cmd/Ctrl + 1–9` to switch).
  * Toggleable **Autohide Header Bar** setting hides the top bar in editor mode, reveals on top-edge hover, and smoothly adjusts top canvas offset.
* **Home Dashboard:**
  * Two-section grid with **Folders** cards and global **Recent** notes across the entire workspace (with folder badges), unified create/rename folder modal, 2-click Trash permanent delete confirmation, pinning, sorting, search (`Cmd/Ctrl + K`), and keyboard-accessible cards.
* **Frameless Three-Column Editor:**
  * **Left Document Tab (`Cmd/Ctrl + [`):** Live `H1`–`H3` heading outline, folder selector, and word/block count.
  * **Center Writing Canvas:** Multi-line auto-wrapping page title, configurable **Page Width** modes (`Normal`, `Bigger`, `Full`), Google Docs-style `Enter` at start of line, unified multi-block selection (`Cmd/Ctrl + A`), hidden scrollbars, and workspace-level Undo/Redo (`Cmd/Ctrl + Z` / `Cmd/Ctrl + Shift + Z`).
  * **Right Vertical Toolbar (`Cmd/Ctrl + ]`):** Quick access to Undo/Redo, Version History, block types, inline formatting, alignment (Left, Center, Right, Justify), media insertion, and system/editorial font picker (updates body, Title, and headings).
* **Blocks, Slash Menu & Inline Tools:**
  * Paragraphs, Headings (`H1`–`H3`), Bulleted & Numbered lists, To-do checkboxes, Toggles, Blockquotes, Callouts, Code blocks, Dividers, Nested sub-page links (`[[` or `/`), Images, and File attachments (15 MB attachment limit).
  * Click-outside dismissal on floating menus/popovers, including the **Slash Menu (`/`)** with keyboard arrow navigation.
  * **Markdown Shortcuts:** `# `, `## `, `### `, `- `, `* `, `1. `, `[] `, `> `, `---`, `[[`.
  * **Word-Hover Spelling Suggestions:** Inline dotted underlines via CSS Custom Highlight API with replacement popovers shown only when hovering over the flagged word.
  * **Image Drawing & Annotation:** Built-in canvas draw editor on attached images (pen colors, brush size, undo stroke, reset, save offline).
* **Version History, Export & Security:**
  * Save and restore timestamped page snapshots (`VersionHistoryModal`) and revert or merge backups with 2-step restore confirmation.
  * Export pages as Markdown (`.md`), sanitized HTML (`.html`), Plain Text (`.txt`), clean multi-page PDF (matching editor font, stripped spellcheck underlines, suppressed browser chrome, repeating page margins), or full workspace backup (`.json`) with custom file naming.
  * Enforces `script-src 'self'` CSP via external `public/theme-init.js` and sanitizes exported/imported HTML markup.

## Tech Stack

* **Frontend:** React 19, TypeScript, Vite 7, Tailwind CSS 4, Lucide React
* **Desktop / Filesystem Backend:** Tauri v2 (Rust, `notify` watcher, `fontdb` system font enumeration)
* **Local Persistence:** Browser IndexedDB (`memoria_db_v1`) + `localStorage` session/settings

## Getting Started

### Prerequisites

* Node.js v18 or higher
* Rust toolchain (optional, only required for Tauri desktop builds)

### Run in Browser

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start the development server:

   ```bash
   npm run dev
   ```

3. Open `http://localhost:5173` (or double-click `Start Memoria.command` on macOS, and use **Menu → Shutdown** to stop cleanly).

### Build & Test

```bash
npm run build   # TypeScript check + Vite production bundle
npm test        # Run utility tests (node --test)
```

### Tauri Desktop Mode (Optional)

```bash
npm run tauri dev
npm run tauri build
```

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd/Ctrl + K` | Open search and command palette |
| `Cmd/Ctrl + W` | Close active note tab |
| `Cmd/Ctrl + Shift + T` | Reopen last closed note tab |
| `Cmd/Ctrl + 1–9` | Switch to Home (`1`) or open note tabs (`2–9`) |
| `Cmd/Ctrl + [` | Toggle left Document Tab (outline) |
| `Cmd/Ctrl + ]` | Toggle right Vertical Toolbar |
| `Cmd/Ctrl + Z` / `Shift + Z` | Undo / Redo (editor & workspace) |
| `Enter` (in Title) | Jump to first body block |
| `Tab` (in block) | Insert tab indentation |
| `/` | Open block slash menu |

## Project Structure

```text
Memoria/Web/
├── Start Memoria.command       # macOS launcher script
├── index.html                  # CSP meta & entry point
├── public/
│   ├── fonts/                  # Self-hosted .woff2 & .ttf fonts
│   ├── icon.svg                # Default theme icon (Figma)
│   ├── icon-dune.svg           # Dune theme icon (Figma)
│   └── theme-init.js           # Pre-paint theme & icon bootstrap
├── src-tauri/                  # Tauri v2 Rust backend (filesystem sync, watcher, fonts)
└── src/
    ├── App.tsx                 # Tab session shell, modals, global shortcuts
    ├── index.css               # @font-face, 133% scale, themes, print & highlight CSS
    ├── types/memoria.ts        # Page, Block, Folder, Version, Asset & Settings types
    ├── db/                     # IndexedDB wrapper & legacy migration
    ├── hooks/                  # Workspace state/undo/sync & settings hooks
    ├── services/backend.ts     # Tauri IPC bridge & font enumeration
    ├── utils/                  # Exporters, asset helpers, spellcheck & tests
    └── components/
        ├── Tabs/               # TopTabBar (autohide in editor)
        ├── Home/               # HomeView (Folder + Recent card grids)
        ├── Editor/             # PageEditor, DocumentOutlinePanel, VerticalToolbar, BlockItem, SlashMenu, ImageDrawModal, SelectionToolbar
        ├── Modals/             # CommandPalette, ExportModal, VersionHistoryModal
        ├── Settings/           # SettingsView
        └── Sidebar/            # SortMenu
```

## License

MIT License. See [LICENSE](LICENSE) for details.
