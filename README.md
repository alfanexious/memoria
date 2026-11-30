# Memoria

Memoria is an offline-first, block-based workspace for notes, documents, and personal knowledge management. Built with a serif-first editorial layout, it stores all pages, nested folders, images, and file attachments locally in the browser using IndexedDB.

## Features

* **Local-First Persistence (`IndexedDB`):** Pages, folders, binary images, and document attachments are stored locally with automatic background saving and zero external network requests.
* **Block-Based Editor:**
  * Supports paragraphs, headings (`H1`, `H2`, `H3`), bulleted and numbered lists, interactive to-do checkboxes, collapsible toggles, blockquotes, callouts, code blocks, and horizontal dividers.
  * **Slash Commands (`/`):** Type `/` on an empty block to insert or convert block types via keyboard navigation.
  * **Markdown Shortcuts:** Typing `# `, `## `, `### `, `- `, `[] `, `> `, or `---` automatically formats the active block.
  * **Inline Formatting:** Highlight text to apply bold, italic, underline, strikethrough, inline code, or subtle background highlights.
* **Offline Media & Attachments:** Paste (`Cmd/Ctrl + V`), drag-and-drop, or upload images and files (PDF, DOCX, TXT, ZIP) directly into any page.
* **Folders & Linking:**
  * Nested folder tree with collapsible sections and quick page creation inside folders.
  * Pin important pages to Favorites, sort lists (Last Edited, Created Date, or Alphabetical), and restore deleted pages from Trash.
  * Quick search (`Cmd/Ctrl + K`) and `[[` internal page linking with automatic backlinks.
* **Multi-Format Export & Backup:**
  * Export individual pages to Markdown (`.md`), standalone HTML (`.html`), Plain Text (`.txt`), or PDF via print stylesheet.
  * Export and restore complete workspace snapshots (`.json` / `.zip`), including embedded images and attachments.
* **Interface & Typography:**
  * Collapsible sidebar (`Cmd/Ctrl + \`), Light, Warm Paper, and Dark themes, and configurable document typography (Serif, Sans-Serif, or Monospace).

## Tech Stack

* **Frontend:** React 19, TypeScript, Vite
* **Styling:** Tailwind CSS
* **Icons:** Lucide React
* **Storage:** Browser IndexedDB (with automatic migration from legacy `localStorage` data)

## Getting Started

### Prerequisites

* Node.js v18 or higher
* `npm`, `pnpm`, or `yarn`

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/your-username/memoria.git
   cd memoria
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the local development server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:5173` in your browser.

### Production Build

```bash
npm run build
npm run preview
```

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd/Ctrl + K` | Open search and command palette |
| `Cmd/Ctrl + \` | Toggle sidebar visibility |
| `/` | Open block command menu on an empty line |
| `[[` | Link to another page in the workspace |
| `Cmd/Ctrl + B` | Bold selected text |
| `Cmd/Ctrl + I` | Italicize selected text |
| `Cmd/Ctrl + U` | Underline selected text |
| `Tab` / `Shift + Tab` | Indent or outdent list items |

## Project Structure

```text
memoria/
├── index.html                  # Entry point and font definitions
├── package.json
└── src/
    ├── main.tsx
    ├── App.tsx                 # Layout shell, collapsible sidebar, and routing
    ├── index.css               # Typography rules, hairline borders, and print styles
    ├── types/
    │   └── memoria.ts          # Data models for pages, folders, blocks, and assets
    ├── db/
    │   ├── memoriaDb.ts        # IndexedDB storage wrapper
    │   └── migrateLegacy.ts    # Legacy localStorage migration utility
    ├── hooks/
    │   ├── useWorkspace.ts     # State and CRUD operations for folders, pages, and blocks
    │   └── useSettings.ts      # Theme, font family, page width, and sidebar state
    ├── utils/
    │   ├── exporters.ts        # Exporters for .md, .html, .txt, .pdf, and .json
    │   └── assetHelpers.ts     # Image and document attachment handlers
    └── components/
        ├── Sidebar/            # Collapsible sidebar, folder tree, and sort controls
        ├── Editor/             # Block editor, slash menu, and selection toolbar
        ├── Settings/           # Typography, theme, storage metrics, and backup settings
        └── Modals/             # Command palette and export dialog
```

## Data & Privacy

Memoria operates entirely client-side with no backend servers, user accounts, or telemetry. All notes, images, and attachments remain inside your browser's IndexedDB storage. Use **Export / Save As** regularly to create portable backups.

## License

MIT License. See [LICENSE](LICENSE) for details.
