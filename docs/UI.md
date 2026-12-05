# FileBop — UI Development Contract (`docs/UI.md`)

> **Read this file before any UI work.** That means any change to HTML, CSS, UnoCSS classes, `src/components/`, page entries, copy, icons, or motion. If what you need isn't covered here, add it here first (a new pattern, token, or string), then build it. Finish every UI task by running the checklist in §15.

---

## 1. Sources and precedence

- `docs/BRAND.md` owns identity: colors and tokens, fonts, logo, voice. Never change a token value only in code. Change `docs/BRAND.md`, `src/styles/tokens.css`, and `uno.config.ts` together.
- This file owns how the UI is built: layout, page anatomy, components, states, copy strings, icons, motion, accessibility.
- `docs/SPEC.md` owns what the product does and promises. UI copy never claims more than SPEC allows.
- On conflict: BRAND.md wins on tokens and identity; this file wins on layout, components, and microcopy; SPEC wins on product truth.

---

## 2. What FileBop's UI is

- An **Operate** product. People arrive to finish one task (crop, merge, convert). The tool is the hero; marketing is one headline.
- Visual world: paper stationery on a studio workbench. Paper-white grounds, solid ink type, flat surfaces with crisp 1px edges, and color that always means something (action, category, or status).
- **One signature detail, used only in the dropzone:** a second sheet behind the dropzone, tilted −2°, echoing the logo's tilted back sheet. Dropped files "land" on it. Everything else stays quiet and precise.
- Honest by default: no fake progress, no unverified claims, nothing shown as working before it works.

---

## 3. Tokens in practice

Use only the semantic classes mapped in `uno.config.ts`:

| Need | Class |
|---|---|
| Page background | `bg-ground` |
| Card, panel, dropzone | `bg-surface` |
| Canvas mat, wells, inactive tabs | `bg-recessed` |
| Hairline, divider | `border-borderSubtle` |
| Input or dropzone dashed edge | `border-borderStrong` |
| Body text, headings | `text-ink` |
| Secondary text | `text-muted` |
| Primary action fill | `bg-brand`, hover `bg-brandHover`, label `text-brandInk` |
| Selected or drag-over tint | `bg-brandSoft` |
| Image category | `text-image`, `bg-imageBg` |
| PDF category | `text-pdf`, `bg-pdfBg` |
| Status | `text-success` / `bg-successBg`, `text-warning` / `bg-warningBg`, `text-error` / `bg-errorBg` |

Rules:
- No hex values, `rgb()`, or Tailwind palette colors (`blue-600`, `gray-*`) in markup or TS. The only exception is the `theme-color` meta tags in §6.1.
- **Opacity modifiers don't work on these tokens.** `bg-ground/95` builds to an opaque color because the tokens are `var()` values. If you need transparency, add a token or use `color-mix()` in CSS.
- Mint and Marigold (`--sticker-*`) are fills only, always with `text-ink` on top. Never use them for text or icons on light grounds.
- Primary button labels use `--brand-primary-ink` (white in light, `#0B0E17` in dark). Add `brandInk: 'var(--brand-primary-ink)'` to `uno.config.ts` the first time a button needs it.
- Radii: `rounded-[6px]` for inputs, chips, and compact buttons; `rounded-[10px]` for buttons, rows, and cards; `rounded-[14px]` for the dropzone and dialogs; `rounded-full` for pills and switches. When a class string repeats 3+ times, add a shortcut in `uno.config.ts`.
- Shadow (`--shadow-float`) only on things that float: dialogs, popovers, toasts, a page thumbnail while it's dragged. Never on resting cards.

---

## 4. Typography

Faces (self-hosted, already imported in `src/main.ts`): `font-display` is Bricolage Grotesque (headings, wordmark); `font-sans` is Figtree (everything else); `font-mono` is JetBrains Mono (only numbers people read or compare).

| Role | Classes |
|---|---|
| Hero h1 (homepage only) | `font-display font-bold text-[clamp(2rem,4vw,3rem)] leading-[1.1] tracking-[-0.03em] text-balance` |
| Tool page h1 | `font-display font-bold text-[1.75rem] leading-[1.2] tracking-[-0.02em] text-balance` |
| Section h2 | `font-display font-semibold text-[1.375rem] leading-[1.25] tracking-[-0.015em]` |
| Row or card title h3 | `font-display font-semibold text-base` |
| Body | `text-base leading-[1.55]` |
| UI small (labels, buttons) | `text-sm font-medium` |
| Readouts (sizes, dimensions, %) | `font-mono text-[0.8125rem] tabular-nums` |

Rules:
- Mono is for values a user reads or compares: `1920 × 1080`, `4.2 MB → 1.3 MB`, `−68%`, `Page 3 of 12`. Never for labels, captions, domains, or decoration.
- `tabular-nums` on every number that updates or sits in a column.
- No all-caps labels, no letter-spaced eyebrows, no single word set apart by color or italic in a headline, no gradient text.
- Casing: tool names are product names in Title Case (`Merge PDF`, `Compress Image`). Everything else is sentence case: headings (`Image tools`), buttons (`Choose files`, `Download ZIP`), labels.
- Use `…` not `...`, and `×` for dimensions. Put a non-breaking space between a number and its unit (`4.2&nbsp;MB`).

---

## 5. Layout

- Containers: `max-w-[1120px]` for the homepage and info pages; `max-w-[1280px]` for tool workbenches; `max-w-[68ch]` for reading text. Horizontal padding is `px-4 sm:px-6`.
- Breakpoints: UnoCSS defaults (`sm` 640, `md` 768, `lg` 1024). Design mobile first; test at 375px, 768px, and 1280px.
- Spacing scale (4px base): 4, 8, 12, 16, 24, 32, 48, 64, 96. Use 4–16 inside a component, 24–32 between groups, and 48–96 between page sections. Vary spacing by importance; don't give every section the same gap.
- Header: 56px (`h-14`), sticky, solid `bg-ground`, with a bottom `border-borderSubtle`. No blur, no transparency.
- One level of containment. No cards inside cards.
- Anchor targets under the sticky header need `scroll-mt-20`.

---

## 6. Page anatomy

### 6.1 Global shell (every page, identical markup)
1. A skip link as the first focusable element: "Skip to content" → `#main`, visible on focus.
2. Header: logo (`/favicon.svg`, 28px, `alt=""`) and the wordmark `FileBop` (`font-display font-bold text-[1.25rem] tracking-[-0.025em]`, `translate="no"`), linking to `/`. Then the nav links `Image tools` and `PDF tools`, then the theme switch (§7.10).
3. `<main id="main">`.
4. Footer: one line, "Files are processed in your browser and never uploaded." Add links to `Privacy` and `Supported formats` only once those pages exist. No link columns, no newsletter, no social icons.
5. `<head>`: `<meta name="theme-color" content="#FBFBF9" media="(prefers-color-scheme: light)">`, `<meta name="theme-color" content="#111318" media="(prefers-color-scheme: dark)">`, the favicon, a per-page `<title>` and description, and `<script src="/theme-init.js"></script>` placed before the module script. The theme script must be synchronous and external, because the CSP blocks inline scripts; that way a saved theme applies before first paint.

### 6.2 Homepage (`/`)
Sections, in this order and nothing else:
1. **Hero.** `lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center`. Left (`lg:col-span-7`): the h1 and subcopy from §10. Right (`lg:col-span-5`): the universal dropzone (§7.2) with the title "Drop any image or PDF", a formats line ("JPG, PNG, WebP or PDF"), and the privacy line. On mobile everything stacks, with the dropzone after the subcopy.
2. **After a drop.** The dropzone's content is replaced by a panel showing the file name (truncated), size, and kind, then the matching tools as tool rows (§7.3), and a secondary button "Choose a different file". How the file reaches the tool page is still open: see §13.
3. **Tool directory.** Two sections, `Image tools` then `PDF tools`. Each has an h2 and a list of tool rows (§7.3): two columns of rows on desktop, one on mobile.

No stats strip, testimonials, "how it works" steps, feature cards, pricing, or FAQ.

### 6.3 Tool page (`/crop-image`, `/merge-pdf`, …)
Top block (always shown): the h1 tool name, one sentence on what the tool does, and the formats and key limits in muted text written as sentences. Example: "Works with JPG, PNG and WebP. Very large photos (over about 16 MP) may not open on iPhone."

The page has three states:

| State | Desktop (≥1024px) | Mobile |
|---|---|---|
| Empty | Large dropzone in a `max-w-[720px]` column, formats and limits under it | Same, full width |
| Working | Two columns. Left: preview on a `bg-recessed` mat (flex-1, min-height 60vh). Right: a 320px settings panel (`bg-surface`, left border) with the primary action pinned to its bottom | Preview on top, settings below in normal flow, primary action in a sticky bottom bar that respects `env(safe-area-inset-bottom)` |
| Done | The result card (§7.7) replaces the settings panel; the preview shows the output | Result card below the preview |

- The original file stays available until the user downloads or clicks `Start over`.
- Multi-file tools (Merge PDF, Images to PDF) show the file list (§7.4) in the working state, and it can be reordered with the keyboard.
- Errors appear inline at the top of the panel (§7.8) and keep the user's file and settings.

### 6.4 PDF page organizer (Reorder & Rotate, Split, delete pages)
- Thumbnail grid: `grid-cols-[repeat(auto-fill,minmax(120px,1fr))]` with gap 16. Each thumbnail is the rendered page on `bg-surface` with a 1px border, and its page number below in mono.
- Selection: click or Space toggles a page; Shift+click selects a range. A selected page gets a 2px `brand` outline and a `bg-brandSoft` caption.
- Toolbar, sticky under the header while pages are selected: `Rotate left`, `Rotate right`, `Delete` (with a confirm dialog), `Extract`, plus the count ("3 selected").
- Reorder: drag with the pointer. With the keyboard, focus a page and press Alt+←/→ (Alt+↑/↓ moves by row). After each move, announce it in a live region: "Page 3 moved to position 5." A thumbnail being dragged gets `--shadow-float`, and text selection is disabled during the drag.

### 6.5 Info pages (`/privacy`, `/supported-formats`)
Reading layout: an h1, prose in `max-w-[68ch]`, h2 sections, and tables for format lists. Same shell as every other page.

---

## 7. Components

Build each component once in `src/components/` and reuse it. Never restyle a component for one page.

### 7.1 Button
| Variant | Style |
|---|---|
| Primary | `bg-brand`, hover `bg-brandHover`, label `text-brandInk`, `text-sm font-semibold h-10 px-4 rounded-[10px]` |
| Secondary | `bg-surface border border-borderStrong text-ink`, hover `bg-recessed` |
| Ghost | no border or background, `text-muted`, hover `text-ink bg-recessed` |
| Destructive | `bg-surface border border-error text-error`, hover `bg-errorBg` |

- Compact size for toolbars: `h-8 px-3 rounded-[6px]`.
- States: the global `:focus-visible` ring; a press state (`active:translate-y-px`); disabled is `opacity-50 cursor-not-allowed`. If the primary action is disabled because input is missing, say why next to it.
- Loading: the label becomes the verb plus "…" ("Merging…"), the button keeps its width, and it gets `aria-busy="true"`.
- Labels name the action and its object: `Merge 4 PDFs`, `Download PNG`, `Download ZIP`. Never `Submit`, `Continue`, `Get started`, or `Learn more`. Never glue arrow glyphs onto labels.

### 7.2 Dropzone (the signature)
- Structure: a `<label>` wrapping a visually hidden `<input type="file">` with the correct `accept`, plus `multiple` where the tool supports it. Click, keyboard, and screen readers then all work through the native input. Drag-and-drop handlers go on the label.
- Look: `bg-surface`, a 2px dashed `border-borderStrong` edge, `rounded-[14px]`, min-height 240px on desktop and 180px on mobile.
- Behind it sits the **back sheet**: a `::before` pseudo-element the same size, `bg-recessed` with a `border-borderSubtle` edge and `rounded-[14px]`, rotated −2° around its center so about 6px shows at the left and bottom.
- Content: the dropzone glyph (§8), a title ("Drop a PDF here", "Drop an image here", or on the homepage "Drop any image or PDF"), "or choose a file" as part of the label, and the formats line in `text-muted text-sm`.
- States:

| State | Change |
|---|---|
| Rest | As described above |
| Hover (pointer) | Border turns `brand` |
| Keyboard focus | Focus ring on the label via `:focus-within` |
| Drag-over | Solid `border-brand`, `bg-brandSoft`, and the back sheet rotates to −4° over 180ms |
| Drop | The file "lands": the front surface settles with a 120ms `translateY(2px)` |
| Rejected file | `border-error`, plus an inline alert below with the reason and the fix (strings in §10) |
| Disabled (while processing) | `opacity-60`, not interactive |

- The privacy line sits under every dropzone: "Processed on your device. Never uploaded." in `text-muted text-sm`.

### 7.3 Tool row (directory)
- Available tool: the whole row is an `<a href="/merge-pdf">`. It holds a 24px glyph in the category color (`text-pdf` or `text-image`), the title (h3) with a one-line description (`text-muted text-sm`) under it, and on desktop the formats on the right (`text-muted text-sm`, body face). `p-4 rounded-[10px]`. On hover it gets a `bg-surface` fill and a `border-borderSubtle` edge; the focus-visible ring applies.
- Tool not built yet: the same layout as a non-interactive `<div>`, with the title and description in `text-muted` and the plain text "Coming soon" on the right. No hover, not focusable. It becomes a link in the same change that ships its route.
- No category chips on rows: the section heading and the glyph color already carry the category.

### 7.4 File row (list of selected files)
- Each `<li>` holds: a kind glyph; the file name (`truncate min-w-0`, full name in `title`); the size (mono, tabular); the page count for PDFs; and a compact ghost `Remove` icon button with `aria-label="Remove {filename}"`.
- Multi-file tools add a reorder handle, Alt+↑/↓ to move the focused row, and a live announcement after each move.
- Filenames are set with `textContent` only.

### 7.5 Settings controls
- **Segmented control** (output format JPEG / PNG / WebP; rotate 90° / 180° / 270°): a radio group (`<fieldset>` with a `<legend>`, visually hidden radios, styled labels) on a `bg-recessed` track. The selected option is raised in `bg-surface text-ink`; the others are `text-muted`.
- **Slider with number field** (quality, percentage): a native `<input type="range">` paired with `<input type="number" inputmode="numeric">` under the same label, kept in sync. Show the unit.
- **Ratio chips** (crop: Free, 1:1, 4:3, 16:9, 3:2): a radio group styled as `rounded-full` chips.
- **Dimension inputs** (resize): width × height number fields with a `Keep aspect ratio` lock toggle (a button with `aria-pressed`).
- **Background color** (JPEG export): a native `<input type="color">` plus a hex text field, defaulting to `#FFFFFF`. Show it only when the output is JPEG and the source has transparency.
- Every control has a visible `<label>`. Helper text goes under it in `text-muted text-sm`, linked with `aria-describedby`.

### 7.6 Progress
- Real progress only. When the operation reports steps (pages merged, files processed), show text like "Merging page 7 of 24" and a determinate bar (4px, `rounded-full`, `bg-brand` on `bg-recessed`).
- When it doesn't, show an indeterminate state: the button reads "Processing…" and a status line explains what's happening. Never invent a percentage.
- Status text goes in a polite live region.

### 7.7 Result card
- Title: the action in past tense ("Compressed", "Merged 4 PDFs").
- Readout (mono, tabular): `4.2 MB → 1.3 MB`, plus `−68%` in `text-success` when the file got smaller. When it got larger or stayed the same, show that plainly in `text-muted` with "The output is larger than the original. Try a lower quality." Never hide it.
- Actions: primary `Download JPG` or `Download ZIP`; secondary `Edit again`; ghost `Start over`.
- Later, once other tools exist: "Use in another tool" links.

### 7.8 Inline alert
- A box with `rounded-[10px] p-3 text-sm`, the status background and status text color, a glyph, and the message.
- The message says what happened and what to do next. Place it next to what it's about.
- Use `role="alert"` for blocking errors and `role="status"` for everything else.

### 7.9 Toast and dialog
- **Toast:** supplementary only (e.g., "Downloaded report-merged.pdf"). Bottom-center on mobile, bottom-right on desktop. `bg-surface` with a border and `--shadow-float`. It dismisses itself after 5s, pauses on hover or focus, and lives inside an `aria-live="polite"` region. A toast is never the only place an error appears.
- **Dialog:** a native `<dialog>` opened with `showModal()`, used to confirm destructive actions. Example: "Delete 3 pages? This can't be undone." with a destructive `Delete pages` button and a secondary `Cancel`. Set `overscroll-behavior: contain`; Escape closes it; focus returns to the button that opened it.

### 7.10 Theme switch
- Three options, System / Light / Dark, as a radio group of compact icon buttons (monitor, sun, and moon glyphs) on a `bg-recessed rounded-full` track. Each option has an `aria-label` and a `title`; the selected one is `bg-surface text-ink`.
- The choice is saved to `localStorage['filebop-theme']` (the key already used in `src/main.ts`). `public/theme-init.js` reads it synchronously and sets `data-theme` before first paint.

---

## 8. Icons

- Custom inline SVG glyphs only. Draw them on a 20×20 grid and render at 20px or 24px, with `stroke="currentColor"`, stroke width 1.75, round caps and joins, and no fills (the logo is the only filled mark). Keep all glyphs in one module, `src/components/icons.ts`, as functions that return an `SVGElement`.
- Decorative glyphs get `aria-hidden="true"`. Icon-only buttons get an `aria-label`.
- No icon libraries (Lucide, Heroicons, etc.), no emoji as icons, no sparkles, rockets, zaps, or shields, and no arrows glued to labels.
- Every glyph grows from the logo's sheet shape (a rounded rectangle with a folded corner):
  - Crop: two offset corner brackets.
  - Resize: a sheet with a diagonal corner handle.
  - Convert: a sheet with a format tag.
  - Compress: a sheet pressed between two bars.
  - Merge: two sheets becoming one.
  - Split: a sheet cut by a dashed line.
  - Reorder: stacked sheets with a swap.
  - PDF to Images: a sheet becoming an image frame.
  - Images to PDF: an image frame becoming a sheet.
  - Dropzone: an outline of the logo's two-sheet stack.

---

## 9. Motion

- Durations: 120ms for hover and press, 180ms for drag-over and panel swaps. Easing: `var(--ease-crisp)`. No bounce, spring, or overshoot.
- Animate `transform` and `opacity` only; color and border changes may use `transition-colors`. Never use `transition: all`; list the properties.
- No scroll-triggered reveals, no page-load entrance animations, no looping decoration.
- The only expressive moment: the back sheet tilting on drag-over and the file "landing" on drop.
- With `prefers-reduced-motion: reduce`, nothing moves and state changes are instant. The global rule for this is already in `tokens.css`.

---

## 10. Copy

Voice: direct, concrete, second person, active verbs. Say what happens to the file.

Approved strings. Use them exactly, and add new ones here before using them:

| Where | String |
|---|---|
| Hero h1 | Edit images and PDFs right in your browser. |
| Hero subcopy | Crop, compress, merge, split, and convert in seconds. Your files never leave your device — no uploads, no accounts, no watermarks. |
| Privacy line (under dropzones) | Processed on your device. Never uploaded. |
| Footer | Files are processed in your browser and never uploaded. |
| Homepage dropzone title | Drop any image or PDF |
| Dropzone secondary | or choose a file |
| Tool not built yet | Coming soon |
| Loading labels | Merging… / Compressing… / Converting… / Rendering pages… / Processing… |
| Encrypted PDF | This PDF is password-protected, and FileBop can't open protected files. Remove the password in your PDF app, then try again. |
| Unreadable file | This file couldn't be read. It may be damaged or not really a {format} file. Try exporting it again. |
| Image too large | This image is {w} × {h} (about {mp} MP), which is more than your browser can process safely. Resize it below {limit} MP, then try again. |
| Unsupported format | FileBop doesn't open {ext} files yet. Supported formats: JPG, PNG, WebP and PDF. |

Rules:
- Never promise "unlimited", "no limits", "any size", "lossless", "zero network requests", or that a PDF will get smaller (SPEC §2.2 and §5.3).
- No vague superlatives (seamless, powerful, cutting-edge, best-in-class, effortless, crisp). No three-word slogans beyond the approved hero line.
- Error messages use second person or name FileBop; never "we".
- Format numbers with `Intl.NumberFormat` and file sizes with `src/utils/format-size.ts`. Never build these strings by hand.
- Filenames and document metadata go in with `textContent` only.

---

## 11. Accessibility and interaction (required)

- Semantic elements first: `<a>` navigates, `<button>` acts, `<label>` labels. No clickable `<div>`s.
- One h1 per page; headings go h1 → h2 → h3 without skipping levels.
- A visible `:focus-visible` ring on everything interactive. The global rule is in `tokens.css`; never remove outlines. Use `:focus-within` for compound controls such as the dropzone.
- Every drag interaction has a click alternative and a keyboard alternative (§6.4, §7.4).
- Status, progress, and errors are announced through live regions, and errors are also shown inline.
- Never use color alone to show state; pair it with text or a glyph.
- Touch: set `touch-action: manipulation` and an intentional `-webkit-tap-highlight-color` globally. Tap targets are at least 40×40px (32px in dense toolbars, with spacing between them).
- Theme: `color-scheme` follows the theme (already set in `tokens.css`), and `<meta name="theme-color">` is set per §6.1.
- Long text: use `truncate` with `min-w-0` in flex rows. A filename must never break the layout.
- Images get explicit `width` and `height`; decorative images get `alt=""`.
- Never block zoom (no `user-scalable=no`).
- Destructive actions need a confirm dialog or an undo.

---

## 12. Banned patterns

Don't ship any of these unless this file is first updated with a reason:
- Purple or indigo, blurple, gradients on backgrounds or text, colored glow shadows.
- A centered hero with a pill badge over three feature cards; stats strips; testimonials; logo walls; numbered "how it works" steps; four-column footers.
- Identical bordered cards for everything; icons in tinted rounded squares; a category chip on every item; colored left-border cards; cards inside cards.
- Glass effects and backdrop blur; fake browser or window chrome in the UI.
- All-caps or letter-spaced eyebrow labels; mono for labels or decoration; middle-dot metadata strings (`A · B · C`); `WORD — fragment` labels; arrows (→) glued to links or buttons; decorative 01 / 02 / 03.
- Fade-up-on-scroll, bounce easing, count-up numbers, animation libraries.
- Placeholder avatars, stock photos, 3D blobs, emoji used as icons.

---

## 13. Decisions

Recorded defaults (2026-12-04). Change them here, not in code:
1. The homepage dropzone works: it accepts a file, detects its kind, and shows the matching tools (§6.2).
2. Tools that aren't built yet appear as non-link rows marked "Coming soon" (§7.3).
3. Casing: tool names in Title Case, everything else in sentence case (§4).

Still open (decide before building):
1. **Getting a file from the homepage to a tool page.** Navigating between pages in a Vite MPA drops in-memory `File` objects. Options:
   - (a) The tool page asks for the file again.
   - (b) Store the file in IndexedDB on drop, read and delete it immediately on the tool page, and clear it on `pagehide`. This stays on the device, but it is temporary on-device storage, so check it against TECH_STACK ("do not persistently store uploaded files").

   Pick one and record it here before building §6.2 step 2.
2. The HEIC rejection message may change if HEIC support ships in Phase 5.

---

## 14. Current homepage gaps (backlog from the 2026-12-04 audit)

`index.html` was written before this file and doesn't comply yet:
- The hero has no dropzone, uses a pill badge above the h1, and the subcopy says "no limits".
- Tool cards are `<article>`s, not links. Each has a redundant category chip, and phase labels ("4 tools · Phase 1", "5 tools · Phase 2") are shown to users.
- The header uses `bg-ground/95` (which builds opaque) plus `backdrop-blur-sm`.
- The theme control is a text button reading "Theme: System", and the theme applies after first paint, so a saved theme flashes.
- The footer uses mono and `—` / `·` patterns.
- Missing: skip link, `theme-color` meta tags, `scroll-mt` on anchor targets, `text-balance` on the h1, `translate="no"` on the wordmark, and global `touch-action`.

Remove an item from this list in the same change that fixes it.

---

## 15. UI checklist (run before calling any UI task done)

- [ ] Re-read the relevant sections of this file and of `docs/BRAND.md`.
- [ ] Only semantic token classes: no hex, no palette colors, no `/opacity` on tokens.
- [ ] Components are reused from `src/components/`, not restyled per page.
- [ ] Every string is in §10 or follows its rules; nothing claims more than SPEC.
- [ ] No banned pattern from §12.
- [ ] Keyboard: tab through the whole page. Every action is reachable, focus is visible, and every drag has a keyboard path.
- [ ] Screen reader: status and errors are announced; icon buttons have labels.
- [ ] Checked at 375px, 768px, and 1280px, in light and dark.
- [ ] Reduced motion: nothing moves.
- [ ] `npm run build` passes.
- [ ] §14 is updated if a backlog item was fixed.
