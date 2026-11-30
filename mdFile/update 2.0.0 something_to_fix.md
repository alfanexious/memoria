# Something to fix

## 1. Suggested Order of Work (Architecture, Security & Tooling)

1. **Repository Hygiene & CI (`.gitignore` + Untrack Build Artifacts + `LICENSE` + ESLint/CI)**
   - Add a comprehensive `.gitignore` (ignoring `node_modules/`, `dist/`, `src-tauri/target/`, `.DS_Store`, and local vault artifacts).
   - Untrack any previously committed build artifacts from Git history (`git rm -r --cached dist src-tauri/target`).
   - Add an explicit `LICENSE` file in the repository root.
   - Configure ESLint and a lightweight CI check workflow to catch TypeScript, lint, and Rust `cargo check` issues automatically.

2. **Security Hardening**
   - **Content Security Policy (CSP):** Define a strict CSP in `tauri.conf.json` and `index.html` blocking unauthorized remote scripts and inline execution.
   - **Sanitize Imported Markdown:** Sanitize all imported `.md` and `.html` content (e.g., via DOMPurify or strict AST filtering) before rendering to prevent XSS injection.
   - **Canonicalize All Rust Paths:** Resolve and validate every filesystem path in `src-tauri` using `std::fs::canonicalize` and verify it stays strictly within the permitted workspace root (preventing path traversal).
   - **Gate the Shutdown Endpoint:** Restrict the Rust shutdown command so it can only terminate the verified child dev-server PID spawned by Memoria, preventing arbitrary process termination.

3. **True Offline Font Self-Hosting**
   - Download and bundle `DM Serif Display`, `Cormorant Garamond`, and monospace font files (`.woff2`) locally inside `public/fonts/`.
   - Remove external Google Fonts `<link>` requests from `index.html` and register local `@font-face` rules in CSS so typography works 100% offline.

4. **Performance & Sync Debouncing**
   - **Debounce Persistence:** Debounce disk/IndexedDB writes (`300ms–500ms`) during rapid typing instead of writing on every keystroke.
   - **Rust Path Index:** Maintain an in-memory `HashMap<PageId, PathBuf>` index in Rust state so reads, renames, and saves do not re-scan the entire directory tree.
   - **Filesystem Watcher Debounce:** Debounce `notify` file-watcher events (`250ms`) and ignore self-triggered writes using a write-lock/hash check to eliminate duplicate loads and feedback loops.

5. **Disk-Sync Conflict Policy, Trash Cleanup & Storage Reliability**
   - **Conflict Policy:** Compare file modification timestamps and content hashes before overwriting; if an external change conflicts with unsaved buffer edits, surface a non-destructive conflict choice (`Keep Local`, `Load Disk Version`, or `Save Copy`).
   - **Trash & Permanent Delete Cleanup:** Ensure permanent deletion removes both the `.md` file and its `.trash/` metadata cleanly, and empty orphaned trash items reliably.
   - **Asset Garbage Collection & Persistent Storage:** Add an asset GC sweep to remove unreferenced images/attachments no longer linked in any page, and call `navigator.storage.persist()` on startup so the browser does not evict local data under storage pressure.

6. **Tauri Bundling & Launcher Reliability**
   - Configure `tauri.conf.json` bundling targets (`.app` / `.dmg` for macOS) for standalone offline distribution, and harden `Start Memoria.command` so it safely checks port availability, tracks PIDs cleanly, and exits reliably when closed.

7. **Automated Test Suite**
   - Expand unit and integration tests covering `useWorkspace` state transitions (tab management, undo/redo stacks, conflict handling) and Rust backend helpers (path canonicalization, markdown parsing, snapshot history, and trash cleanup).

---

## 2. UI & Editor Fixes (From Screenshot)

### Layout, Framing & Scale
- **Global 133% UI Scale:** Increase the base root sizing (`html { font-size: 133%; }` or equivalent layout scaling) so typography, spacing, controls, and reading surfaces render 133% larger across the entire app.
- **Frameless Unified Background:** Remove borders, drop shadows, and contrasting card/panel frames on the **Home Dashboard**, **Text Page**, and **Document Tab** so all surfaces share the exact same background color seamlessly.
- **Centerize Text Page:** Center the writing page horizontally within the available viewport canvas with balanced margins.
- **Pin Left & Right Floating Panels to Viewport Edges:** When the **Document Tab** (left) and **Toolbar** (right) are open, keep them fixed to the left and right outer edges of the viewport rather than crowding or shifting the centered text page.

### Navigation, Tabs & Tooltips
- **Add New Tab Button (`+`) & `Cmd/Ctrl + T`:** Restore the `+` new tab trigger in the top tab bar and bind `Cmd/Ctrl + T` to open a new note tab alongside the existing `Cmd/Ctrl + W` close shortcut.
- **Delayed Hover Tooltips on Buttons:** Add accessible delayed tooltips (`~400ms` hover delay) across all icon buttons in the top bar, toolbar, and panels so hovering briefly reveals each button's action name and shortcut.

### Editor Keyboard & Slash Menu Behavior
- **Enter on Title Moves to Body:** Pressing `Enter` while focused on the page `Title` moves focus directly to the first line/block of the document body (creating an empty first paragraph block if none exists).
- **Tab Key Inserts Indentation in Text:** Pressing `Tab` inside a text block inserts a tab/indent (`\t` or configured tab width) instead of moving browser focus away from the editor.
- **Slash Menu (`/`) Keyboard Scroll Follow:** When `/` is open and the user navigates options with `ArrowUp` / `ArrowDown`, automatically scroll the slash command dropdown (`scrollIntoView({ block: 'nearest' })`) so the highlighted item stays visible without scrolling the underlying document page.
- **Hover-Only Red-Dot Spelling Suggestions:** Display spelling/word suggestions *only* when hovering the mouse over a word marked with a red dot underneath (do not pop open automatically while typing or clicking elsewhere).

---

## 3. Verification Checklist

- [ ] `.gitignore` excludes `node_modules`, `dist`, and `src-tauri/target`; `LICENSE` and ESLint CI pass.
- [ ] CSP is active, imported Markdown is sanitized, Rust paths are canonicalized, and Shutdown only kills Memoria's dev PID.
- [ ] Network tab shows zero external font requests; local `.woff2` fonts render offline.
- [ ] Typing and external file edits trigger debounced saves without duplicate reloads.
- [ ] Global scale is 133%, dashboard/page/document tab have no outer frames and match the background color, and open sidebars stay pinned to the left/right edges while the text page stays centered.
- [ ] `+` button and `Cmd/Ctrl + T` create new tabs; hovering buttons shows delayed tooltips.
- [ ] Pressing `Enter` in Title jumps to line 1 of body; `Tab` indents text; `/` arrow navigation scrolls the command list instead of the page; red-dot word suggestions appear only on hover.