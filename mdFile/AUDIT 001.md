# AUDIT 001 — Memoria Audit

## Bottom Line
Memoria is clean and fast for solo local note-taking, but it is not safe against untrusted `.json` backups or external filesystem tampering. The biggest risks are unsanitized HTML rendering from backup imports (XSS), an unvalidated `kill` call in Tauri shutdown, and silent data loss during backup restore or fast tab close.

---

## Key Findings

### [CRITICAL]

1. **Issue (`src/utils/exporters.ts`, `src/components/Editor/BlockItem.tsx`, `src/components/Editor/SelectionToolbar.tsx`):** Unsanitized HTML injected from backups, HTML exports, and inline code formatting.
   - **What breaks:** Restoring or merging a tampered `.json` backup writes raw `block.content` straight into `innerHTML` and exported `.html` files without sanitization, and the CSP allows `'unsafe-inline'` scripts. Wrapping selected text in inline code also inserts unescaped text via `insertHTML`.
   - **How to fix:** Sanitize every block's HTML through the existing allow-list sanitizer (`sanitizeInlineHtml`) during backup import and HTML export, escape selected text before inserting inline code, and remove `'unsafe-inline'` from the script CSP by moving the theme bootstrap script to a separate bundled script.

2. **Issue (`src-tauri/src/lib.rs` — `shutdown_dev_server`):** Arbitrary PID termination via `.memoria.pid`.
   - **What breaks:** Shutdown reads any text from `.memoria.pid` and passes it directly to `kill -TERM` without verifying the PID is numeric or still belongs to Memoria's Vite dev server. A stale OS-recycled PID or modified file can terminate an unrelated process.
   - **How to fix:** Parse the PID as a positive integer, verify the running process command line belongs to Memoria's dev server before signaling it, or track the spawned child handle directly in Rust state instead of trusting a PID file.

---

### [HIGH]

3. **Issue (`src-tauri/src/lib.rs` — `validate_within_workspace`, `write_note`):** Symlink escape and unsanitized note IDs in file paths.
   - **What breaks:** When a target directory does not exist yet, path validation falls back to the uncanonicalized path, allowing an existing symlink inside `~/Documents/Memoria` to write outside the workspace. In `write_note`, `note.id` is interpolated straight into the filename without sanitizing path separators or `..`.
   - **How to fix:** Canonicalize the nearest existing ancestor directory and confirm it stays inside the canonical workspace root, and restrict `note.id` to safe alphanumeric/UUID characters before building filenames.

4. **Issue (`src/hooks/useWorkspace.ts`, `src/App.tsx`, `src/components/Home/HomeView.tsx`):** Destructive restore and permanent delete lack confirmation, rollback, and undo safety.
   - **What breaks:** Restoring a backup wipes all pages, folders, and assets before writing new ones, with no confirmation prompt, no rollback if writing fails partway, and without clearing the old undo stack (so pressing Undo reverts into stale pre-restore data). Permanent note delete and folder delete also fire on a single click.
   - **How to fix:** Add a confirmation step before full backup restore and permanent delete, clear undo history after restore, and validate all backup records before clearing existing IndexedDB stores.

5. **Issue (`src/hooks/useWorkspace.ts` — `loadAll`, `src-tauri/src/lib.rs` — `parse_note_file`):** External edits to plain Markdown files are ignored and later overwritten.
   - **What breaks:** Plain `.md` files created outside Memoria have an empty `updatedAt` timestamp, so the sync comparison never sees them as newer than the IndexedDB copy. External edits never load into the app and get overwritten on the next save.
   - **How to fix:** Populate `updatedAt` from the file's OS modification time in Rust when metadata is absent, and surface a non-destructive conflict prompt if both disk and local buffer changed.

6. **Issue (`src/hooks/useWorkspace.ts` — `persistPage`, `src-tauri/src/lib.rs` — `restore_item`):** Unflushed debounced edits lost on tab close, and restored notes lose their folder on disk.
   - **What breaks:** Closing a browser tab within 350ms of typing drops pending debounced saves because React unmount cleanup does not reliably complete on unload. Restoring a trashed note on disk always moves it back to the workspace root instead of its original folder.
   - **How to fix:** Flush pending writes on `pagehide` / `visibilitychange` (or keep IndexedDB writes immediate while debouncing disk sync), and pass the note's folder path when restoring from `.trash/`.

---

### [MEDIUM]

7. **Issue (`src/utils/assetHelpers.ts`, `src/hooks/useWorkspace.ts`):** Unbounded base64 file uploads in memory and IndexedDB.
   - **What breaks:** Any attached file is converted to a base64 data URL (~33% larger) and kept in React memory (`assetsById`), causing high memory usage or silent quota failures with large images or PDFs.
   - **How to fix:** Enforce a clear per-file size limit with a user-facing error toast, and store binary `Blob`s in IndexedDB with on-demand object URLs instead of keeping all base64 strings in state.

8. **Issue (`src/services/backend.ts`, `src/db/memoriaDb.ts`):** Swallowed disk-sync errors and premature IndexedDB transaction resolution.
   - **What breaks:** Every Tauri backend call catches and ignores errors silently, and `runTx` resolves on `req.onsuccess` rather than `tx.oncomplete`, missing transaction commit or quota failures. Users believe changes are saved when disk or storage actually failed.
   - **How to fix:** Resolve IndexedDB write transactions on `tx.oncomplete` with `tx.onerror`/`tx.onabort` rejection, and surface failed disk or storage writes via a toast or persistent warning indicator.

9. **Issue (`src/hooks/useWorkspace.ts` — `restoreWorkspace`, `mergeWorkspace`):** Backup restore/merge leaves orphaned versions and skips Tauri disk sync.
   - **What breaks:** Restoring a backup does not clear old version snapshots from IndexedDB, and neither restore nor merge writes imported notes and folders to `~/Documents/Memoria` in Tauri mode.
   - **How to fix:** Clear the `versions` store during full restore, and sync restored or merged pages and folders to the Rust backend when running in Tauri.

10. **Issue (`src/index.css`, `src/components/Home/HomeView.tsx`):** Keyboard navigation blocked on Home cards and hidden scrollbars remove scroll cues.
    - **What breaks:** Folder and note cards use clickable `<article>` elements with no keyboard focusability (`tabIndex` or `Enter`/`Space` handling), locking keyboard-only users out of opening notes from Home. Hiding all scrollbars globally also removes visual indication that long notes, toolbars, or menus can scroll. Rename folder still blocks the thread with `window.prompt`.
    - **How to fix:** Make card titles real `<button>` links (or add keyboard activation) while keeping action buttons separate, show subtle hover/scroll fade indicators where scrollbars are hidden, and reuse the folder `<dialog>` modal for renaming.

---

### [LOW]

11. **Issue (`src/components/Editor/BlockItem.tsx`, `src/components/Editor/SelectionToolbar.tsx`):** Reliance on deprecated `document.execCommand`.
    - **What breaks:** Inline bold/italic/underline, inline code, and `Tab` insertion rely on `document.execCommand`, which behaves inconsistently across browser engines and can miss React state sync if `input` events do not fire.
    - **How to fix:** Migrate inline formatting and tab insertion to explicit `Selection`/`Range` DOM operations and dispatch a state sync immediately after each toolbar command.

---

## Quick Questions
- Is Memoria meant to accept untrusted `.json` backups or shared `.md` files from other people, or strictly single-user local files?
- Are you shipping the Tauri desktop app soon, or staying browser-only (which determines whether Rust disk-sync fixes are urgent)?
