# Vite-File — Phase 4 Public-Product Readiness QA Report

This document records the verification results for Phase 4 (`#45`, `#46`, `#47`, `#50`, `#51`, `#52`, `#53`, `#54`) executed against the production Vite MPA build (`dist/`) on branch `feat/phase-4-public-readiness`.

---

## 1. Automated Test Suites Executed

| Check | Command | Scope | Result |
|---|---|---|---|
| Production build & typecheck | `npm run build` | `tsc --noEmit` + Vite 6.4.6 MPA build (333 modules, 13 HTML entries, PDF.js asset sync) | **Pass** (`0` errors, built in `1.72s`) |
| Unit tests | `npm run test` | `tests/image/*.test.ts` & `tests/pdf/*.test.ts` | **Pass** (`26/26` passed in `242.82ms`) |
| Phase 4 QA & privacy/a11y/compat suite | `python3 tests/e2e/public_readiness_test.py` | Bundle budgets, `public/_headers`, CSP enforcement, zero-upload guards, footer/info pages, WCAG AA contrast, dialogs/progressbar/keyboard flows, responsive viewports, emulated mobile UA profiles, WebGL fallback, 20-page PDF memory cleanup | **Pass** (`0` errors, exit `0`) |
| Phase 2 Image E2E regression | `python3 tests/e2e/image_tools_test.py` | Image compression, cropping, resizing, conversion against `vite preview` | **Pass** (`All Phase 2 image tools E2E acceptance tests passed.`) |
| Phase 3 PDF E2E regression | `python3 tests/e2e/pdf_tools_test.py` | PDF merge, split, reorder, PDF-to-images, images-to-PDF against `vite preview` | **Pass** (`All Phase 3 PDF tools E2E acceptance tests passed.`) |

---

## 2. Bundle & Asset Budgets

Measured on `dist/` produced by `npm run build` with `build.assetsInlineLimit: 0`:

- **Homepage initial app shell (gzipped):** **`61,699` bytes (~60.25 KiB)** — well within the `<= 500 KB` budget in `docs/SPEC.md` and `docs/TECH_STACK.md`.
  - `index.html`: `4,924` B
  - `theme-init.js`: `212` B
  - `assets/format-size-Du77YMwo.js`: `4,192` B
  - `assets/lenis-BlnnmBjJ.js`: `6,938` B
  - `assets/main-DMY6cUyD.js`: `15,655` B
  - `assets/theme-switch-BMuSWEct.css`: `7,008` B
  - `assets/theme-switch-DIXO7fgY.js`: `6,462` B
  - `assets/timeline-Cirpt71D.js`: `16,308` B
- **Self-hosted font subsets:** All `11` `.woff2` files emit as standalone static assets under `dist/assets/*.woff2` (largest: `bricolage-grotesque-latin-wght-normal-DLoelf7F.woff2` at `41.34 kB` raw); zero `data:font/woff2` URIs remain in `dist/assets/*.css`.
- **Info page shell chunks (`/privacy`, `/supported-formats`, `/help`):**
  - `privacy.html`: `10.08 kB` (`3.03 kB` gzip)
  - `help.html`: `13.45 kB` (`3.25 kB` gzip)
  - `supported-formats.html`: `13.95 kB` (`3.58 kB` gzip)
  - `assets/info-page-BKQ-ChZA.js`: `0.23 kB` (`0.20 kB` gzip) — zero `three`, `pdf-lib`, `pdfjs-dist`, or `fflate` imported on info pages.
- **Lazy-loaded engine chunks (loaded on demand only):**
  - `assets/es-ybYO28pK.js` (`pdf-lib`): `437.10 kB` (`180.72 kB` gzip)
  - `assets/pdf-AVAxhmeW.js` (`pdfjs-dist`): `501.34 kB` (`149.73 kB` gzip)
  - `assets/3d-ClMtZalv.js` (`three`): `690.11 kB` (`176.08 kB` gzip)
  - `assets/browser-DMN3_0Vc.js` (`fflate`): `8.85 kB` (`4.43 kB` gzip)
- **Largest single static asset in `dist/`:** `assets/models/zippered-pencil-pouch.glb` at **`2,398,232` bytes (~2.29 MiB)** — well below Cloudflare Pages' `< 25 MiB` per-file ceiling.

---

## 3. Privacy, Network & CSP Enforcement Audit (`#52`)

- **HTTP headers verified from `public/_headers` in local production server:**
  - Document routes (`/`, `/privacy`, `/supported-formats`, `/help`, tool routes):
    - `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`
    - `X-Frame-Options`: `DENY`
  - Cache rules verified:
    - `/assets/main-DMY6cUyD.js`: `public, max-age=31536000, immutable`
    - `/assets/models/boxing-glove.glb`: `public, max-age=86400, must-revalidate`
    - `/assets/pdfjs/pdf.worker.min.mjs`: `public, max-age=86400, must-revalidate`
- **Production CSP violations discovered and resolved (strict CSP preserved without loosening):**
  1. **`font-src 'self'` vs small inlined WOFF2 subsets:** Vite 6's default `assetsInlineLimit` (`4096` bytes) base64-inlined small `@fontsource-variable/*` `.woff2` subsets into CSS as `data:font/woff2;base64,...`. Fixed by setting `build.assetsInlineLimit: 0` in `vite.config.ts`.
  2. **`connect-src 'self'` vs Three.js embedded GLB textures:** `THREE.GLTFLoader` used `ImageBitmapLoader` (`fetch(blob:)`) for binary textures inside `.glb` assets, triggering `connect-src 'self'` violations on `/compress-image`. Fixed by registering a `GLTFLoader` plugin in `src/animations/3d/core/asset-loader.ts` that uses `THREE.TextureLoader` (`<img>` loading covered by `img-src 'self' blob: data:`).
- **Zero-upload & zero-egress verification:** Active processing flows on `/crop-image`, `/compress-image`, `/merge-pdf`, `/pdf-to-images`, and `/reorder-pdf` recorded zero non-origin requests, zero filename/byte uploads, and zero `securitypolicyviolation` or `console.error` events.

---

## 4. Accessibility & UI Contract Audit (`#51`, `docs/UI.md §15`)

- **Global shell & navigation across all 13 routes:**
  - Every HTML entry exposes `<main id="main" tabindex="-1">` for skip-link focus and renders the single-row 4-link footer (`[data-site-footer]`: `/compress-image`, `/privacy`, `/supported-formats`, `/help`) via `src/components/site-footer.ts` with `aria-current="page"` on active info pages.
- **Interactive ARIA & keyboard verification:**
  - `openConfirmDialog` and `openStartOverDialog` (`src/components/dialog.ts`) expose `aria-labelledby` and `aria-describedby`; `Escape` dismissal cleanly restores focus to the opener trigger.
  - Operation progress tracks (`src/components/operation-animation.ts`) expose `role="progressbar"`, `aria-label="Operation progress"`, `aria-valuemin="0"`, `aria-valuemax="100"`, and dynamic `aria-valuenow`.
  - Pre-check in `src/animations/3d/core/renderer.ts` avoids `THREE.WebGLRenderer` instantiation errors when WebGL is unavailable or disabled.
- **WCAG AA contrast (Light & Dark themes across sampled routes in `public_readiness_test.py`):**

| Route | Theme | Elements Checked | Minimum Contrast Ratio Observed |
|---|---|---|---|
| `/` | Light / Dark | 26 / 26 | `4.61:1` / `6.73:1` |
| `/compress-image` | Light / Dark | 16 / 16 | `6.69:1` / `6.80:1` |
| `/merge-pdf` | Light / Dark | 16 / 16 | `6.69:1` / `6.80:1` |
| `/privacy` | Light / Dark | 28 / 28 | `6.88:1` / `7.34:1` |
| `/supported-formats` | Light / Dark | 81 / 81 | `6.88:1` / `6.80:1` |
| `/help` | Light / Dark | 59 / 59 | `6.46:1` / `6.73:1` |

- **UI hygiene check (`docs/UI.md §15`):** Static scan across all `30` modified/added HTML and TS files confirmed zero `/opacity` modifiers on CSS-variable tokens, zero `.innerHTML` interpolation, and zero hardcoded hex colors in UI styles (only `<meta name="theme-color">` tags and the JPEG matte fallback `'#FFFFFF'`).

---

## 5. Responsive Layout, Compatibility & 20-Page PDF Profiling

- **Responsive viewports:** Zero horizontal overflow (`scrollWidth <= clientWidth`) verified across `375x812`, `768x1024`, and `1280x800` on all 13 routes.
- **Emulated mobile touch profiles (`ios_safari_emulated` `390x844`, `android_chrome_emulated` `393x851`):** Zero horizontal overflow on core & info routes (`/`, `/compress-image`, `/merge-pdf`, `/privacy`, `/supported-formats`, `/help`) and successful compression flow on `/compress-image`.
- **WebGL fallback:** Simulated WebGL unavailability (`getContext('webgl'|'webgl2') -> null`) on `/compress-image` hid `[data-operation-stage-3d]` with `0` WebGL canvases, zero console errors, and completed compression via the 2D progress track.
- **20-page PDF memory & cleanup benchmark (`/reorder-pdf`):**
  - 20-page PDF thumbnail render: `1402 ms`
  - 20-page PDF save/build: `88 ms`
  - Object URLs (`URL.createObjectURL` / `URL.revokeObjectURL`): **`20` created / `20` revoked** on Start Over -> New File.

---

## 6. Remaining Manual QA Sign-off (`#50`)

Automated Playwright browser checks in this environment executed on headless **Google Chrome** (`channel="chrome"`) with iOS Safari and Android Chrome viewport/UA emulation (Playwright standalone WebKit/Firefox binaries were not installed). Before closing `#50`, run manual verification on native targets:

- [ ] **Desktop Safari (macOS):** Verify layout, Canvas export, PDF.js worker rendering, WebGL/2D fallback, and file download naming across image & PDF tools.
- [ ] **Desktop Firefox:** Verify `<input type="file">`, drag-and-drop, PDF page grid keyboard reordering, and ZIP downloads.
- [ ] **Desktop Microsoft Edge:** Quick regression smoke check on tool pages and downloads.
- [ ] **Physical iOS Safari (iPhone/iPad):** Verify mobile touch interactions, Files app picker, ~16.7 MP Canvas limit handling on high-res photos, and file save sheet.
- [ ] **Physical Android Chrome:** Verify touch drag/drop fallback, downloads, and memory behavior on multi-page PDFs.
- [ ] **Manual Screen Reader Pass (VoiceOver / NVDA):** Spot-check live region announcements (`aria-live`), dialog focus traps, and 2D progressbar announcements during live image/PDF operations.
