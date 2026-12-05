# Feature Update: Dune Theme & Dune Font

## 1. Overview
Add a **Dune** theme and **Dune** font preset to Memoria:
- **Light Mode (`Arrakis in Day`):** Sunlit desert parchment surfaces paired with burnished gold text.
- **Dark Mode (`Arrakis Night`):** Warm desert obsidian surfaces paired with luminous spice-gold text.
- **Dune Font Preset:** Self-hosted Dune-inspired geometric display typeface for titles, folder headers, and the `Memoria` brand mark, paired with `Cormorant Garamond` for long-form body prose.

Selecting the **Dune** theme in **Settings** applies the Dune palette and switches the display font to **Dune** by default. Users can also select the **Dune** font independently from the editor's custom font dropdown.

---

## 2. Self-Hosted Dune Typography
To keep Memoria 100% offline with zero external network requests, bundle the font files locally under `src/assets/fonts/` and register them via `@font-face`:

- **Display Font (`--font-dune-display`):** `Dune Rise` (or bundled geometric wide-tracked display `.woff2`, fallback `'Cinzel', serif`)
  - Applied to: `Memoria` top-left brand mark, note titles, folder card titles, and `H1` headings.
  - Styling: `letter-spacing: 0.04em` on the `Memoria` brand mark and `0.01em` on page titles for clean geometric spacing without cramped ligatures.
- **Body Font (`--font-dune-body`):** `Cormorant Garamond` (self-hosted `.woff2`)
  - Applied to: Editor body paragraphs, lists, blockquotes, tab labels, and card excerpts so extended reading remains legible.
- **Custom Font Dropdown Integration:** Register `Dune` at the top of the MS Word-style font picker alongside system fonts so users can apply it to any note or toggle back to `DM Serif Display` at any time.

---

## 3. Color Tokens & CSS Variables

### Light Mode: `Arrakis in Day`
- `--bg-canvas`: `#F4EDE0` (sunlit desert sand background)
- `--bg-surface`: `#EDE3D2` (cards, floating toolbars, modals)
- `--bg-surface-hover`: `#E5D8C2` (card and menu hover state)
- `--border-hairline`: `#D4C3A3` (1px hairline borders for cards, tabs, and inputs)
- `--text-gold-primary`: `#8C6218` (burnished gold for `Memoria` brand mark, titles, folder names, and active tab text)
- `--text-gold-body`: `#3A2E1B` (deep bronze-umber for body text)
- `--text-gold-muted`: `#7A6644` (timestamps, note counts, and shortcut badges)
- `--accent-gold`: `#B58328` (active tab underline, `+ New Note` button background, focus rings)
- `--accent-gold-contrast`: `#FAF5EB` (text inside primary gold buttons)

### Dark Mode: `Arrakis Night`
- `--bg-canvas`: `#12100E` (deep desert night background)
- `--bg-surface`: `#1A1714` (cards, floating toolbars, modals)
- `--bg-surface-hover`: `#231F1A` (card and menu hover state)
- `--border-hairline`: `#302921` (1px hairline borders for cards, tabs, and inputs)
- `--text-gold-primary`: `#E2B857` (luminous gold for `Memoria` brand mark, titles, folder names, and active tab text)
- `--text-gold-body`: `#DFCFA6` (warm champagne-gold for body text)
- `--text-gold-muted`: `#96835E` (timestamps, note counts, and shortcut hints)
- `--accent-gold`: `#C99A38` (active tab underline, `+ New Note` button, focus borders)
- `--accent-gold-contrast`: `#12100E` (text inside primary gold buttons)

---

## 4. Component Styling Rules
- **Unified Top Header Bar:** Match `--bg-canvas` (`#F4EDE0` in Arrakis in Day, `#12100E` in Arrakis Night) with no background shift or frame separation. Render the active tab with `--text-gold-primary` and a `2px` `--accent-gold` bottom indicator.
- **Cards & Folders:** Apply `--bg-surface` with `1px solid var(--border-hairline)`, shifting to `--bg-surface-hover` and `--accent-gold` border on hover.
- **Floating Panels & Popovers:** Style the left `Document Tab` outline, right vertical `Toolbar`, `/` slash command menu, and hover word-suggestion popover with `--bg-surface`, `1px solid var(--border-hairline)`, and gold text tokens.
- **PDF Export Override:** Force `@media print` and PDF export output to black text on a white page using standard serif fonts, with red-dot underlines hidden.

---

## 5. State Persistence & Settings UI
- Add a **Theme Style** selector in **Settings** (`Default` | `Dune`) persisted in workspace config alongside `light` / `dark` mode.
- Set `data-theme="dune"` and `data-mode="light" | "dark"` on `document.documentElement` so theme and font changes apply immediately across all open tabs without reloading.

---

## 6. Verification Checklist
- [ ] Bundle Dune display `.woff2` files locally in `src/assets/fonts/` and verify zero external font requests offline.
- [ ] Selecting **Dune** in Settings activates **Arrakis in Day** (light mode), **Arrakis Night** (dark mode), and the **Dune** display font.
- [ ] `Dune` appears in the editor's custom font selector and applies cleanly to titles and headings.
- [ ] Top header bar background matches the main canvas color seamlessly in both modes.
- [ ] Long multi-line titles wrap cleanly onto new lines with the Dune font without clipping.