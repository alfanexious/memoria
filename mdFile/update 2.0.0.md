# Update 2.0.0 — Memoria

## 1. Architecture & Codebase Refactoring
- **Rust Backend Rewrite (Tauri v2):** Migrate storage, file watching, font enumeration, and process lifecycle management from browser-only storage to a lightweight Rust backend reading and writing local `.md` files directly on disk.
- **Codebase Reduction & Abstraction:** Remove unused components, redundant state wrappers, and dead code from v1 to keep both the Rust backend and frontend minimal and maintainable.
- **External File Sync:** Use the Rust `notify` crate to watch the workspace directory so external edits to `.md` files update open tabs automatically.

## 2. UI & Typography Overhaul
- **Typography:**
  - **Brand Mark (`Memoria`) & Titles:** `DM Serif Display`
  - **Body Text, Tabs & Cards:** `Cormorant Garamond`
- **Remove Cover & Icon Features:** Strip page cover banners and emoji/icon pickers from all pages and data models.
- **Theme Support:** Retain top-right light/dark mode toggle (`#191919` dark canvas with `#242424` elevated surfaces and hairline borders).

## 3. Navigation & Workspace Layout
- **Figma / Browser-Style Tab Bar:**
  - Pin the `Memoria` Home tab on the far left of the top bar.
  - Open notes as closable tabs beside it, with a `+` button to open a new note tab.
  - Support keyboard shortcuts: `Cmd/Ctrl + T` (new tab), `Cmd/Ctrl + W` (close tab), `Cmd/Ctrl + Shift + T` (reopen closed tab), and `Cmd/Ctrl + 1–9` (switch tabs).
  - Persist open tabs across app restarts.
- **Home Tab Workspace Manager:**
  - Replace the collapsible left dashboard sidebar with a dedicated Home tab grid.
  - Include a wide `+` creation bar at the top for creating new notes and folders.
  - Display notes and folders as clean cards showing title (`DM Serif Display`), body excerpt (`Cormorant Garamond`), and last-modified timestamp (`Today, 14:10`, `May 10, 11:30`).

## 4. Three-Column Document Editor
- **Left Floating Panel (`Document Tab`):** Google Docs-style live heading outline (`H1`–`H3`) for jumping between sections. Toggle visibility with `Cmd/Ctrl + [`.
- **Center Canvas (`Page`):** Distraction-free writing area with document-level selection and formatting.
- **Right Floating Panel (`Toolbar`):** Compact vertical formatting bar inspired by MS Word (headings, bold, italic, underline, strikethrough, lists, alignment, font selector). Toggle visibility with `Cmd/Ctrl + ]`.

## 5. Core Functional Features
- **Custom System Font Picker:** Query installed OS fonts via Rust and expose an MS Word-style font dropdown so any system font can be applied (replacing the 3-font restriction).
- **Timestamped Version History:** Save local revision snapshots with exact date and time metadata, allowing users to inspect and restore earlier versions.
- **Inline Red-Dot Word Suggestions:** Highlight flagged or misspelled words with a subtle red dot indicator; clicking the word opens a popover with replacement suggestions.
- **File & Folder Undo / Redo:** Track file and folder creation, renaming, moves, and deletions in an undo/redo stack (`Cmd/Ctrl + Z` / `Cmd/Ctrl + Shift + Z`), backed by a recoverable `.trash/` directory on disk.
- **One-Click Launcher & Clean Shutdown:**
  - **`Start Memoria.command`:** Double-clickable macOS shell script that launches the dev server/app without manually opening Terminal, records the server PID, and opens the app window.
  - **In-App Shutdown Button:** Add a `Shutdown` action inside the top-right `...` menu that signals the Rust backend to terminate the tracked `npm run dev` PID and exit cleanly.

## 6. Bug Fixes
- **Fix `Cmd/Ctrl + A` followed by `Delete` Undo Bug:**
  - *Root Cause:* Per-block input histories lose state when a cross-block selection deletes multiple blocks simultaneously.
  - *Fix:* Implement a unified document-level undo/redo history stack that snapshots the entire block tree prior to bulk deletions, ensuring `Cmd/Ctrl + Z` restores all deleted content in one step.

## 7. Implementation & Verification Checklist
- [ ] Scaffold Tauri v2 + Rust commands (`read_workspace`, `write_note`, `list_system_fonts`, `trash_item`, `restore_item`, `shutdown_dev_server`).
- [ ] Implement `Start Memoria.command` with `chmod +x` and PID tracking.
- [ ] Build the top tab bar with pinned `Memoria` Home tab, note tabs, `+` button, and session persistence.
- [ ] Build the Home tab card grid and top `+` creation bar for notes and folders.
- [ ] Build the three-column editor (`Document Tab` outline, centered `Page`, vertical `Toolbar`) styled with `DM Serif Display` and `Cormorant Garamond`.
- [ ] Implement document-level undo/redo and verify `Cmd + A` -> `Delete` -> `Cmd + Z` restores full page content.
- [ ] Verify red-dot word suggestion popover, timestamped history restore, custom OS font switching, and the `Shutdown` button terminating the dev process.