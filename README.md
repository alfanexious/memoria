# Memoria

Memoria is an offline-first, editorial workspace for notes, documents, and personal knowledge management. It combines a browser-style tab workflow, a frameless three-column writing canvas, local IndexedDB persistence, and an optional Tauri v2 Rust backend for direct filesystem sync in `~/Documents/Memoria`.

## Features

* **Offline-First Storage & Tauri Filesystem Sync:**
  * Stores pages, folders, version snapshots, and binary assets locally in IndexedDB with debounced writes (`350ms`), persistent storage requests, and startup orphan-asset cleanup.
  * When running via Tauri, reads and writes Markdown notes (`.md` with metadata) directly to `~/Documents/Memoria` and watches external filesystem edits.
  * Bundles self-hosted `.woff2` fonts (`DM Serif Display`, `Cormorant Garamond`, `Inter`, `JetBrains Mono`) in `public/fonts/` with zero external network requests.
* **Browser-Style Tabs & Autohide Header:**
  * Pinned **Memoria** home tab alongside closable note tabs (`Cmd/Ctrl + W` to close, `Cmd/Ctrl + Shift + T` to reopen, `Cmd/Ctrl + 1–9` to switch).
  * Header bar automatically hides in editor mode and reveals smoothly on top-edge hover.
* **Home Dashboard:**
  * Two-section grid with **Folder (`N`)** cards and **Recent** note cards, wide `+` note creation bar, breadcrumb folder navigation, pinning, sorting, search (`Cmd/Ctrl + K`), and Trash restore/delete.
* **Frameless Three-Column Editor:**
  * **Left Document Tab (`Cmd/Ctrl + [`):** Live `H1`–`H3` heading outline, folder selector, and word/block count.
  * **Center Writing Canvas:** Centered editorial page (`133%` base UI scale), `Enter` from title jumps to the first body block, unified multi-block selection (`Cmd/Ctrl + A`), and workspace-level Undo/Redo (`Cmd/Ctrl + Z` / `Cmd/Ctrl + Shift + Z`).
  * **Right Vertical Toolbar (`Cmd/Ctrl + ]`):** Quick access to Undo/Redo, Version History, block types, inline formatting, alignment, media insertion, and system/editorial font picker (updates body, Title, and headings).
* **Blocks, Slash Menu & Inline Tools:**
  * Paragraphs, Headings (`H1`–`H3`), Bulleted & Numbered lists, To-do checkboxes, Toggles, Blockquotes, Callouts, Code blocks, Dividers, Images, and File attachments.
  * Frosted-glass **Slash Menu (`/`)** with keyboard arrow navigation and scroll follow.
  * **Markdown Shortcuts:** `# `, `## `, `### `, `- `, `* `, `1. `, `[] `, `> `, `---`.
  * **Word-Hover Spelling Suggestions:** Inline dotted underlines via CSS Custom Highlight API with replacement popovers shown only when hovering over the flagged word.
  * **Image Drawing & Annotation:** Built-in canvas draw editor on attached images (pen colors, brush size, undo stroke, reset, save offline).
* **Version History & Multi-Format Export:**
  * Save and restore timestamped page snapshots (`VersionHistoryModal`).
  * Export pages as Markdown (`.md`), standalone HTML (`.html`), Plain Text (`.txt`), PDF (print view), or full workspace backup (`.json`).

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
BankOfIdea/
├── Start Memoria.command       # macOS launcher script
├── index.html                  # CSP meta, theme bootstrap, entry point
├── public/fonts/               # Self-hosted .woff2 fonts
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
