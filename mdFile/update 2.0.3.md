# Update 2.0.3 — Memoria

## 1. Functional Updates

### 1.1 Automatic Save Snapshots
* **Background Version History:** Automatically capture timestamped snapshots (`YYYY-MM-DD HH:mm:ss`) in the background after debounced editing intervals (e.g., every 30–60 seconds of active edits or after a 5-second idle pause) without requiring manual `Cmd/Ctrl + S` triggers.
* **Deduplication & Retention:** Skip creating a snapshot if the document content hash matches the most recent saved version, and cap automatic snapshots per note (e.g., latest 50 versions) to keep disk usage compact.

### 1.2 Move Note to Folder / Remove from Folder (Move to Main)
* **In-Note Folder Control:** Add a folder selector/badge in the active note's header or `•••` overflow menu (as well as the Home Tab card `•••` menu) so users can organize a note without dragging cards.
* **Actions Supported:**
  * **Move to Folder:** Select any existing folder from a dropdown list to move the active note into that folder immediately.
  * **Remove from Folder (Move to Main):** If the note is currently inside a folder, display a **Remove from Folder** / **Move to Main** option that moves the note back to the root workspace level.

### 1.3 File Import
* **Import Local Files into Memoria:** Add an **Import File** action in the Home Tab toolbar and `•••` menu supporting `.md`, `.txt`, `.html`, and `.json` backup files.
* **Behavior:**
  * Importing `.md`, `.txt`, or `.html` parses the content into a new Memoria page (using the filename or top `H1` as the title) and opens it in a new tab.
  * Importing a `.json` workspace archive restores/merges notes, folders, and attachments cleanly.
  * Ensure all imported HTML/Markdown content is sanitized before rendering.

### 1.4 Dune Theme & Font Implementation
* Implement the **Dune** theme (**Arrakis in Day** for light mode, **Arrakis Night** for dark mode, gold typography tokens, and self-hosted **Dune** display font) following the full specification in `Dune_update.md`.

---

## 2. UI & Layout Bug Fixes

### 2.1 To-Do List Checkbox Alignment
* **Issue:** In to-do list blocks, the checkbox sits vertically centered (`align-items: center`) relative to the block container, which misaligns it when a to-do item wraps onto multiple lines or sits beside the `+` and `⋮⋮` gutter handles.
* **Fix:** Align the to-do checkbox (`align-items: flex-start`) with the **first line of text** (matching the text baseline/cap-height via a small top margin, e.g., `margin-top: 0.25em`) so the checkbox stays anchored to line 1 regardless of how many lines the to-do text wraps across.

---

## 3. Verification Checklist
- [ ] Editing a note automatically creates deduplicated timestamped snapshots in the History modal without manual saving.
- [ ] Opening the folder menu inside a note allows moving it to any folder or removing it back to the main root workspace, updating Home Tab folder counts and badges immediately.
- [ ] Multi-line to-do list items keep their checkbox aligned with the first line of text rather than floating in the vertical middle.
- [ ] Clicking **Import File** imports `.md`, `.txt`, `.html`, and `.json` files cleanly into the workspace.
- [ ] The **Dune** theme and font work in both light and dark modes per `Dune_update.md`.