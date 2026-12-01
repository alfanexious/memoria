# Memoria Update 2.0.1

## 1. Analysis & Architectural Suggestions

1. **Fix Undefined CSS Tokens (`--bg-editor`, `--bg-sidebar`)**
   - `src/index.css` defines `--bg-canvas`, `--bg-surface`, `--bg-page`, `--bg-subtle`, `--bg-hover`, and `--bg-active`.
   - Six files still reference removed v1 tokens (`--bg-editor` / `--bg-sidebar`), causing missing/transparent backgrounds on modals and popovers:
     - `src/components/Modals/ExportModal.tsx`
     - `src/components/Editor/SlashMenu.tsx`
     - `src/components/Sidebar/SortMenu.tsx`
     - `src/components/Toast.tsx`
     - `src/components/Editor/BlockItem.tsx`
     - `src/components/Editor/SelectionToolbar.tsx`
   - **Action:** Replace `--bg-editor` with `--bg-surface` and `--bg-sidebar` with `--bg-subtle` (or `--bg-canvas`).

2. **Debounced Persistence & Asset Cleanup**
   - **Action:** Debounce `putPage` and `syncNoteToBackend` (`300ms–400ms`) in `src/hooks/useWorkspace.ts` during rapid typing so disk/IndexedDB writes do not fire on every keystroke.
   - **Action:** Add an orphan-asset garbage collection pass on startup to remove unreferenced images/attachments.

---

## 2. Features & UX Updates

### Editor & Typography
- **Title & Heading Font Picker:** Allow the page Title and Heading blocks (`h1`, `h2`, `h3`) to change font family via the toolbar font picker (instead of being locked to `--font-display`).
- **Remove Below-Text Suggestion Bar:** Remove the extra suggestion pill row rendered underneath text blocks in `BlockItem.tsx`.
- **Word-Hover-Only Spelling Suggestions (Google Docs / MS Word Style):** Display spelling/word suggestions *only* when hovering the mouse directly over the red-dotted word itself — never across the entire line or block.
- **Glassmorphism Slash Menu (`/`):** Give `SlashMenu.tsx` a 50% transparent background with `backdrop-filter: blur(...)` (`bg-[var(--bg-surface)]/50 backdrop-blur-md`) so it looks like frosted glass.

### Home Tab Layout
- **Two-Section Home Dashboard:** Split the Home tab below the `+` creation bar into two labeled sections:
  1. `Folder (N)` — folder cards grid.
  2. `Recent` — all note cards grid.

### Media, Header & Animations
- **Image Drawing / Annotation:** Attached images can be edited inline with a Draw overlay (freehand pen, color picker, clear/undo, save edited image back to offline asset storage).
- **Autohide Header Bar:** Auto-hide `TopTabBar` in editor view and smoothly reveal it when hovering near the top edge of the window.
- **Hover & Click Micro-Animations:** Add smooth hover and click transitions/press feedback across cards, tabs, and buttons (respecting `prefers-reduced-motion`).

---

## 3. Bug Fixes

- **Bullet List Dot Alignment:** Fix `bullet_list` in `BlockItem.tsx` so the `•` marker is vertically centered/aligned with the first line of text instead of sitting low.
- **Remove `Cmd/Ctrl + T` & `+` Tab Button:** Remove the `Cmd/Ctrl + T` shortcut in `App.tsx` and remove the `+` new-tab button in `TopTabBar.tsx` (note creation remains on the Home tab `+` bar and Command Palette).
- **Restore Export Page Background:** Fix the missing background in `ExportModal.tsx` (caused by undefined `var(--bg-editor)` / `var(--bg-sidebar)`).

---

## 4. Verification Checklist

- [ ] Export modal, slash menu, sort menu, toast, and selection toolbar all render solid/glass backgrounds (zero `--bg-editor` / `--bg-sidebar` references left).
- [ ] Title and `h1`–`h3` headings reflect font changes from the font picker.
- [ ] Below-text spell suggestion bar is gone; hovering directly on a flagged word opens its suggestion popover.
- [ ] Slash menu `/` renders with a 50% transparent frosted-glass background.
- [ ] Home tab displays `Folder (N)` section above `Recent` notes grid.
- [ ] Attached images open an inline Draw editor and save changes offline.
- [ ] Header bar auto-hides in editor mode and reveals on top-edge hover.
- [ ] Bullet list dot (`•`) aligns with the text line; `Cmd/Ctrl + T` and TopTabBar `+` button are removed.
