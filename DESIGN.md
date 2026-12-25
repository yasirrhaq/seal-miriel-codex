# Seal Miriel Codex — design rules

Rules for every page and component. Follow them when adding or changing UI; if a new need doesn't fit,
extend this file first, then build. Styles live in `resources/css/app.css`; reuse its classes before adding new ones.

## 1. Principles

1. **Miriel first, honest always.** Show Miriel data when it exists. Anything from the codex (another server)
   is labelled as such. Never guess a value to fill a gap; say what isn't recorded.
2. **Scan, then dig.** Lists and cards show the few facts people decide on; details live in the popup.
3. **Stay in place.** Clicking opens a popup or expands in place. No scroll jumps, no flashes, no surprise navigation.
4. **One look everywhere.** Same control height, same chip shapes, same spacing on every page.

## 2. Theme tokens

Use the CSS variables, never raw colours (except the fixed rarity and branch colours below).

| Token | Use |
| --- | --- |
| `--bg`, `--surface`, `--surface-2`, `--line` | page, cards, inset areas / chips, borders |
| `--ink`, `--soft` | main text, secondary text (labels, notes) |
| `--accent`, `--accent-soft` | the one highlight colour (gold); active tab, primary emphasis |
| `--link` | links and the Miriel badge |
| `--t-common` `--t-uncommon` `--t-rare` `--t-vrare` | drop rarity only (slate, green, blue, purple) |
| `--radius` 14px, `--radius-sm` 9px | cards / inner boxes and controls |

Dark (soft slate) and light (warm paper) themes both come from these tokens; check both when adding colour.
No pure black or white, no gradient text, no glass effects.

## 3. Typography

- Font: Manrope, one family in several weights.
- Page title `h1` 1.55rem/700; card title `h3` .95rem/600; item/monster names in cards `.mon-name` ~1.05rem/650.
- Body 15px; secondary text `.note` .85rem in `--soft`; tiny labels (`.col-label`, `.tier-label`) .68–.72rem uppercase.
- Prose max ~72ch (`.desc`, `.lead`).

## 4. Layout

- **Shell:** fixed sidebar (grouped nav with game-sprite icons) + main column. Mobile: sidebar becomes a drawer.
- **Page head:** `.page-head` = `h1` + `.count` ("506 of 6,159"). Optional `.lead` sentence below, then the filter bar.
- **Filter bar** (`.filters`):
  - search input on its own full-width row first;
  - selects each inside a `<label>` with a short `<span>` label above;
  - every control 38px high and .9rem text (inputs, selects, buttons, tab chips, checkbox labels);
  - `Reset` last; tab groups (`.tabs`) for 2–6 mutually exclusive choices, selects for more.
- **Grids:** `.cards` (auto-fill, ≥310px) for cards; `.grid` for 2–3 info cards; `.table-wrap` + `table.list` for
  ranked/numeric data. Long lists page with "Show more (N left)", never infinite scroll.
- **Accordions:** a full-width `.acc-head` button (title, small summary line, ▸ chevron). Closed by default;
  a search opens matching sections. Native `<details class="acc-d">` is fine for static sections.
- Cards are never nested inside cards; use an inset box (`--surface-2` background) instead.

## 5. Chips and tags — pick by what it is

All chips in a row sit on one centre line and keep their own height (`.refs`/`.evo-row` use `align-items: center`).
Never let a row stretch a chip.

| Component | Class | Use for | Looks |
| --- | --- | --- | --- |
| Record link | `<Ref>` → `.ref` | anything you can open (item, monster, map, NPC, quest…) | pill, `--surface-2`, 24px icon, name, optional `×qty`/note |
| Value badge | `.badge` | a fact about the record (Lv 45, Cooking Lv 1, 120,000 Cegel) | small gold pill |
| Muted badge | `.badge.soft` | secondary fact (kind, chapter, "special") | small grey pill |
| Source tag | `.src-tag` | where data comes from: `Miriel` / `codex` | small outlined pill, pushed right |
| Kind tag | `.kind-tag` + `.exchange`/`.quest`/`.needs` | what a row *is* (repeatable exchange, quest step, needs quest) | small rounded-rect, tinted |
| Reward tags | `.give-tag[data-k]` | what a row gives (EXP, Fame, Cegel, Items, Random) | tiny tinted pill |
| Rarity | `.tier[data-tier]` / `[data-tier]` on a section | drop tier only | rarity colour |
| Trade chip | `.trade-chip`, `.trade .ref` | inside give/get columns | equal-width box, full names wrap (no "…") |

Rules: one badge per fact; don't put a link inside a badge; quantities go in the chip (`×10`), not a separate badge;
names are never cut with an ellipsis where the name is the information.

## 6. Data honesty

- Miriel values win. Codex-only data: `.src-tag codex` on the row, or `.warn-note` at the top of a codex-only page.
- Mixed sources stay apart (e.g. "Loot · Miriel Bale drop lists" vs "Loot · codex lists").
- Missing data is stated ("result not recorded", "No requirement is recorded") — never filled with a guess.
- Inferred labels say they are inferred (e.g. "repeatable" = sets no quest flag), in the tag's `title`.
- Numbers: `fmt()` thousands separators; signed stats with `signed()`; % as given by the data.

## 7. Icons and images

- Every record shows its picture if one exists: `<Thumb type row size>` (items 32/24px sprites, monster/NPC portraits,
  skill icons, map thumbnails). Missing art = blank tile of the same size, never a broken image.
- Sizes: 24px in chips, 32–36px in lists/tiles/boards, 44–64px in card and popup headers. Same size for the same role.

## 8. Popups and interaction

- Records open in the shared modal (`modalTo(route, type, id)` → `?m=type-id`): shareable URL, ← Back for chains,
  ✕ / Esc / backdrop to close, ☆ Save to My list. Modal-only views go in `ModalHost`'s `MODAL_ONLY`.
- Small contextual info (map dots) uses an inline popover clamped inside its container, not a second modal.
- Hover may highlight related things (skill path, pet parents); clicking never scrolls or flashes the page.
- Loading: "Loading…" status text; failures: message + "Try again" (or Reload for stale code), never a blank box.

## 9. Accessibility

- Text contrast ≥ 4.5:1 in both themes; `--soft` only for secondary text.
- Buttons are `<button>`, links are `<RouterLink>`; icon-only buttons get `aria-label`.
- Toggles use `aria-pressed`, accordions `aria-expanded`; animations respect `prefers-reduced-motion`.

## 10. Don'ts

- No coloured side stripes on cards (use a tinted border/background).
- No stretched chips, no mixed control heights in a filter bar, no ellipsis on names users need to read.
- No nested cards, no gradient text, no decorative glass, no arbitrary z-index values.
- No invented data, rates, schedules or requirements.
