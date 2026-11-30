# Project Plan: Bank of Idea

## 1. Overview & Vision
**Bank of Idea** is a fast, distraction-free, text-focused note-taking web application designed specifically for capturing, storing, and refining raw ideas. 

Instead of overwhelming the user with heavy formatting toolbars, nested folders, or complex databases, **Bank of Idea** treats every entry as a lightweight "deposit" consisting primarily of a **Title** and a **Text Body**. The goal is zero friction between having a spark of inspiration and saving it safely.

---

## 2. Tech Stack
Chosen for fast local scaffolding, zero external API dependencies, and seamless verification in Antigravity's browser environment:
- **Framework:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS
- **Icons:** `lucide-react`
- **Storage / Persistence:** Browser `localStorage` (with automatic saving and JSON/Markdown export & import for backups)

---

## 3. Data Model (`src/types/idea.ts`)
Each idea stored in the bank follows this TypeScript interface:

```ts
export interface Idea {
  id: string;          // Unique identifier (e.g., crypto.randomUUID())
  title: string;       // Short headline of the idea
  content: string;     // Plain-text body describing the idea
  isPinned: boolean;   // Keeps high-priority ideas at the top
  isArchived: boolean; // Moves parked/completed ideas out of the active view
  createdAt: string;   // ISO 8601 timestamp
  updatedAt: string;   // ISO 8601 timestamp
}
```

---

## 4. Core Features & User Flows

### A. Capture & Create ("Deposit Idea")
- **Primary Action:** A prominent **"+ New Idea"** button in the sidebar/header.
- **Keyboard Shortcut:** Pressing `Alt + N` (or `Ctrl/Cmd + K` to focus search/create) immediately creates a blank idea and focuses the **Title** input.
- **Auto-Save:** Every keystroke in the Title or Text area updates state and persists to `localStorage` automatically (debounced ~300ms) with a subtle `"Saved"` status indicator.

### B. Two-Pane Workspace (Browse & Edit)
- **Left Pane (Idea Vault List):**
  - Displays a scrollable list of saved ideas sorted by `isPinned` (first) and `updatedAt` (newest first).
  - Each card displays: **Title** (bold, single-line truncate), **Text Preview** (first 2 lines of content), **Relative Timestamp** (e.g., `"2m ago"`), and a **Pin icon** if pinned.
- **Right Pane (Distraction-Free Text Editor):**
  - Clean, oversized **Title** input field at the top.
  - Full-height, comfortable **Text** `<textarea>` below for writing out the idea in plain text.
  - Footer metadata showing **Created date**, **Last updated time**, **Word count**, and **Character count**.
- **Responsive Mobile Layout:** On smaller screens (`< 768px`), show the Idea List by default and slide/switch into the Editor view when an idea is selected, with a clear `"← Back to Ideas"` button.

### C. Search & Organization
- **Instant Search Bar:** Filters ideas in real time by matching query text against both `title` and `content` (case-insensitive).
- **Filter Tabs:**
  - `All` (active, non-archived ideas)
  - `Pinned` (starred/pinned ideas only)
  - `Archived` (stored/parked ideas)

### D. Quick Actions per Idea
- **Pin / Unpin:** Toggle priority status.
- **Copy Idea:** One-click button to copy `Title + "\n\n" + Content` to clipboard with a confirmation toast.
- **Archive / Restore:** Move an idea to the archive or bring it back to active ideas.
- **Delete:** Permanently remove an idea (with a simple inline confirmation prompt to prevent accidental deletion).

### E. Data Portability & Appearance
- **Export / Import:**
  - **Export Markdown (`.md`):** Downloads all ideas formatted cleanly as Markdown sections (`# Title` + text body).
  - **Export JSON (`.json`):** Full structured backup.
  - **Import JSON (`.json`):** Merge or restore ideas from a backup file.
- **Theme Toggle:** Clean Light Mode (warm paper aesthetic) and Dark Mode (low-glare slate aesthetic), saved in `localStorage`.

---

## 5. UI / UX Design Direction
- **Visual Style:** Calm, tactile, editorial note-taking interface (inspired by Apple Notes and Bear).
- **Color Palette:**
  - *Light Mode:* Warm off-white canvas (`#FAF9F6`), pure white editor surface (`#FFFFFF`), subtle warm gray borders (`#E5E5E0`), deep charcoal text (`#1C1917`), warm amber/gold accent (`#D97706`) for pins and primary actions.
  - *Dark Mode:* Deep obsidian/slate canvas (`#121316`), elevated dark panel (`#181A1F`), subtle border (`#272A30`), soft off-white text (`#F3F4F6`).
- **Typography:** Clean sans-serif (`Inter` / system UI) for UI and titles, with generous line-height (`1.7`) in the text body for effortless reading and brainstorming.

---

## 6. Directory Structure
```text
bank-of-idea/
├── index.html
├── package.json
├── tailwind.config.js
├── plan.md
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── types/
    │   └── idea.ts              # Idea interface & filter types
    ├── hooks/
    │   ├── useIdeas.ts          # CRUD operations, search, sort & localStorage sync
    │   └── useTheme.ts          # Light/Dark mode persistence
    ├── utils/
    │   ├── storage.ts           # Safe localStorage read/write & initial welcome seed
    │   └── exportImport.ts      # JSON & Markdown export/import helpers
    └── components/
        ├── Sidebar.tsx          # Search bar, filter tabs, New Idea button, Idea list
        ├── IdeaCard.tsx         # Individual idea preview card in the list
        ├── IdeaEditor.tsx       # Title input, text body textarea, action toolbar & stats
        ├── EmptyState.tsx       # Helpful prompt when no idea is selected or list is empty
        └── Toast.tsx            # Lightweight notification banner (e.g., "Copied to clipboard")
```

---

## 7. Phased Implementation Roadmap (Agent Execution Steps)

### Phase 1: Project Initialization
1. Scaffold a new Vite + React + TypeScript project in the workspace root (or current directory).
2. Install dependencies: `lucide-react`, `tailwindcss`, `postcss`, `autoprefixer`.
3. Configure Tailwind CSS with class-based dark mode (`darkMode: 'class'`).

### Phase 2: Data & Storage Layer
1. Create `src/types/idea.ts` with the `Idea` model.
2. Implement `src/utils/storage.ts` with safe `localStorage` persistence under the key `bank_of_idea_v1` and 2 helpful starter ideas on first visit (e.g., *"Welcome to Bank of Idea"* explaining how the app works).
3. Implement `src/hooks/useIdeas.ts` handling:
   - `createIdea()`
   - `updateIdea(id, partial)`
   - `deleteIdea(id)`
   - `togglePin(id)`
   - `toggleArchive(id)`
   - Real-time search & tab filtering.

### Phase 3: Core UI Components
1. Build `Sidebar.tsx` and `IdeaCard.tsx` with search input, `All / Pinned / Archived` filter pills, and smooth active selection states.
2. Build `IdeaEditor.tsx` with auto-focusing Title input, clean full-height Textarea, toolbar buttons (Pin, Copy, Archive, Delete), live save indicator, and word/character counter.
3. Build `EmptyState.tsx` for empty search results or when no idea is currently open.
4. Assemble responsive split-pane layout in `App.tsx`.

### Phase 4: Polish, Shortcuts & Backup
1. Add `useTheme.ts` and a Light/Dark mode toggle button in the sidebar footer.
2. Add `exportImport.ts` and header/footer menu actions for **Export `.md`**, **Export `.json`**, and **Import `.json`**.
3. Wire up keyboard shortcuts (`Alt + N` for new idea, `Escape` to clear search).
4. Add lightweight `Toast.tsx` feedback for Copy, Export, Import, and Delete actions.

---

## 8. Verification & Browser Testing Checklist
Once built, start the dev server (`npm run dev`) and verify the following flows in the browser:
- [ ] **Initial Load:** App loads cleanly without console errors and displays starter ideas.
- [ ] **Create Idea:** Clicking **"+ New Idea"** creates a new entry, focuses the Title input, and allows typing both Title and Text.
- [ ] **Persistence:** Refreshing the page preserves newly created and edited ideas from `localStorage`.
- [ ] **Search & Filter:** Typing in the search bar filters matching titles/text immediately; switching between `All`, `Pinned`, and `Archived` shows the expected subsets.
- [ ] **Pin & Delete:** Pinning moves an idea to the top of the list; deleting removes it after confirmation.
- [ ] **Export & Theme:** Toggling Dark/Light mode updates the entire UI cleanly, and clicking Export downloads a valid `.md` or `.json` file.