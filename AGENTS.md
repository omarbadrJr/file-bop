# Vite-File — Agent Guidelines (`AGENTS.md`)

> **RULE #1 — NEVER PUSH TO `main` (PRs ONLY INTO `dev`).**  
> Never run `git push origin main`, never push directly to `dev`, never force-push, and never commit directly to `main`. All agent work happens on a feature branch off `dev` (`feat/...`, `fix/...`, `docs/...`), pushed to that branch, and opened as a Pull Request into `dev`. Once a feature branch is merged into `dev`, mark all assigned/linked issues for that PR as closed (`Done`) and delete the merged branch (local and remote if not already deleted). Production promotion to `main` (`vite-file.omarbadr.tech`) is strictly manual.

> **RULE #2 — EVERY UI CHANGE STARTS AT `docs/UI.md`.**  
> Before touching HTML, CSS, UnoCSS classes, `src/components/`, page entries, copy, icons, or motion, read `docs/UI.md` (and `docs/BRAND.md` for tokens). If what you need isn't in `docs/UI.md`, add it there first, then build it. Run the `docs/UI.md` checklist (§15) before calling any UI task done.

---

## 1. Project Overview & Source Docs

**Vite-File** is a free, 100% client-side browser utility for image editing and PDF manipulation hosted on **Cloudflare Pages** (`vite-file.omarbadr.tech`). User files never leave the browser.

Read these canonical docs before making architectural, visual, or scope decisions:
- `docs/BRAND.md` — Visual identity, WCAG AA light/dark tokens, Logo Concept #2, typography, voice, and anti-slop guardrails.
- `docs/UI.md` — UI development contract: layout, page anatomy, components, states, copy strings, icons, motion, accessibility, and the UI checklist. **Mandatory before any UI work.**
- `docs/SPEC.md` — Product scope, acceptance criteria, roadmap (Phases 1–5), and limitations.
- `docs/TECH_STACK.md` — Official stack, bundle budgets, excluded technologies, and change-control policy.
- `docs/ARCHITECTURE.md` — Client-side processing flow, Vite MPA routing, CSP headers, and Cloudflare Pages deployment.

---

## 2. Official Tech Stack & Hard Bans

| Layer | Technology |
|---|---|
| Language | TypeScript 5.8 (`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`) |
| Build & Routing | Vite 6 (Multi-Page App — static HTML entry per tool in `vite.config.ts`) |
| UI | Vanilla TypeScript + Semantic HTML |
| Styling | UnoCSS (`presetWind3`) + CSS custom properties in `src/styles/tokens.css` |
| Motion & Smooth Scroll | `animejs` (choreographed timelines & micro-interactions) + `lenis` (smooth scrolling), honoring `prefers-reduced-motion` |
| Fonts | Self-hosted WOFF2 via `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/figtree`, `@fontsource-variable/jetbrains-mono` |
| Image Engine | HTML5 Canvas API + `createImageBitmap` |
| PDF Structure | `pdf-lib` *(fallback: `@cantoo/pdf-lib` if modern student PDFs hit parser issues)* — lazy-loaded |
| PDF Rendering | `pdfjs-dist` + self-hosted worker, `cmaps/`, `standard_fonts/` in `public/assets/pdfjs/` — lazy-loaded |
| Markdown Engine | Client-side Markdown parser + strict HTML sanitizer (lazy-loaded on Markdown routes) |
| ZIP Packaging | `fflate` (client-side multi-file export bundling) — lazy-loaded |
| Hosting | Cloudflare Pages (`dist/` output, `public/_headers` for CSP & caching) |

**Do NOT introduce:**
- Any frontend framework (React, Vue, Svelte, Preact, Solid, Astro, Next.js, etc.).
- Any third-party animation/scroll runtime other than `animejs` and `lenis` (no GSAP, Framer Motion) or icon library (Lucide, Heroicons, etc. — use custom inline SVGs in `src/components/icons.ts` per `docs/UI.md §8`). All motion must honor `prefers-reduced-motion`.
- Any backend, Cloudflare Worker, database, R2/S3 storage, auth, analytics, or third-party CDN (including Google Fonts).
- Any new dependency without first justifying why Vanilla TS + Browser APIs cannot solve it cleanly.

---

## 3. Directory Structure

```text
vite-file/
├── AGENTS.md                 # This file
├── docs/                     # BRAND.md, UI.md, SPEC.md, TECH_STACK.md, ARCHITECTURE.md
├── index.html                # Homepage entry (register new tool routes in vite.config.ts)
├── public/
│   ├── _headers              # Cloudflare Pages CSP & immutable /assets/* cache headers
│   ├── favicon.svg           # Adaptive light/dark Logo Concept #2
│   └── logo-mark*.svg        # Light, dark, and monochrome SVG marks
├── src/
│   ├── main.ts               # Homepage entry (fonts, UnoCSS, tokens, theme toggle)
│   ├── animations/           # Anime.js timelines, scroll reveals, and Lenis smooth scroll
│   ├── styles/tokens.css     # Exact light/dark CSS variables mapped in uno.config.ts
│   ├── components/           # Reusable Vanilla TS UI primitives (Dropzone, FileList, Dialog, Toast)
│   ├── features/
│   │   ├── image/            # Pure Canvas processing modules (decoupled from DOM)
│   │   ├── pdf/              # Pure pdf-lib & PDF.js modules (decoupled from DOM)
│   │   └── markdown/         # Pure sanitized Markdown/HTML conversion modules (decoupled from DOM)
│   ├── workers/              # Web Workers (add only when profiling shows UI blocking)
│   └── utils/                # Validation, download, ZIP (fflate), object-url, format-size, errors
├── package.json
├── tsconfig.json
├── vite.config.ts
└── uno.config.ts
```

- Keep processing engines (`src/features/`) strictly decoupled from DOM rendering (`src/components/`, page entries).
- Do not scaffold empty placeholder files for future phases.

---

## 4. Build, Typecheck & Test Commands

```bash
npm run dev        # Start Vite dev server
npm run typecheck  # Run tsc --noEmit (strict TS check)
npm run build      # Run tsc --noEmit && vite build → dist/
npm run preview    # Preview production dist/ locally
```

- Always run `npm run build` (which includes `tsc --noEmit`) before claiming a task complete.
- Keep the initial app shell `≤ 500 KB` gzipped (excluding lazy-loaded PDF/codec chunks) and every individual static asset `< 25 MiB` (Cloudflare Pages limit).
- Never add a service worker in the initial release.

---

## 5. Coding, Design, Privacy & Security Conventions

- **Strict TypeScript:** Respect `noUncheckedIndexedAccess` and `noUnusedLocals`; avoid `any` and non-null assertions (`!`).
- **DOM Safety:** Treat all filenames and document metadata as untrusted input. Use `textContent` / DOM APIs — never interpolate user data into `innerHTML`.
- **Resource Cleanup:** Always call `URL.revokeObjectURL()` when previews/downloads finish or files are removed; clear temporary canvases (`width = 0; height = 0`) and destroy PDF.js document proxies (`pdfDoc.destroy()`).
- **Image Safeguards:** Verify actual `blob.type` returned by `canvas.toBlob()` (never mislabel PNG fallback bytes); composite transparency onto a user-selected background (default `#FFFFFF`) for JPEG; verify EXIF orientation on portrait phone photos; guard against mobile Safari's ~16.7 MP Canvas pixel-area limit before drawing.
- **PDF Safeguards:** Lazy-load `pdf-lib` and `pdfjs-dist` only on PDF routes; bundle multi-file outputs into a single ZIP via `fflate`; fail gracefully on encrypted or malformed PDFs (never attempt password bypass); never claim `pdf-lib` compresses PDFs.
- **Design System & Accessibility:**
  - Use the semantic UnoCSS tokens defined in `uno.config.ts` / `src/styles/tokens.css` (`bg-ground`, `bg-surface`, `text-ink`, `text-muted`, `bg-brand`, `text-pdf`, `text-image`, etc.) — never hardcode hex colors, never use low-contrast pastels for text, and never apply `/opacity` modifiers (e.g. `bg-ground/95`) to CSS-variable tokens.
  - Keep `tabular-nums` on file sizes, dimensions, and progress counters; use `font-mono` only for numeric/technical readouts.
  - Every drag-and-drop control and page-reordering flow must have a full keyboard alternative, visible `:focus-visible` ring, and screen-reader status announcements.
  - Follow `docs/UI.md` for every layout, component, state, string, icon, and motion decision; it overrides any conflicting example elsewhere.
- **CSP Hygiene:** Keep `public/_headers` strict (`default-src 'self'`, `font-src 'self'`, `connect-src 'self'`, `img-src 'self' blob: data:`, `worker-src 'self' blob:`). Only add `'wasm-unsafe-eval'` if/when an optional WASM codec (e.g., HEIC) is explicitly approved and enabled.
- **Git Discipline:** Branch off `dev` (`feat/...`, `fix/...`, `docs/...`), push to the feature branch, and open a PR into `dev`. Once merged into `dev`, close all assigned/linked issues for that PR (`Done`) and delete the merged feature branch (local and remote if still present). **NEVER push directly to `main` or `dev`.**
