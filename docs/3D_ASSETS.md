# Vite-File — 3D Assets Inventory & Rules (`docs/3D_ASSETS.md`)

> **Status: Phases 1–3 Implemented — all 10 GLB models live in `public/assets/models/`, `boxing-glove.glb` active in `CompressionScene` (`/compress-image`), remaining 9 assets staged for optional Phases 4–5 scenes**

---

## 1. Verified Asset Inventory

All 10 `.glb` files below were measured on disk. Total size is **10,986,164 bytes (~10.99 MB)**, and every individual file is well below Cloudflare Pages' **25 MiB** per-asset limit.

| Filename | Exact Size | Intended Operation / Role | Current Location | Target Location | Status |
|---|---|---|---|---|---|
| `flatbed-document-scanner.glb` | `125,828` B (`123 KB`) | PDF to images | `public/assets/models/flatbed-document-scanner.glb` | `public/assets/models/flatbed-document-scanner.glb` | Staged in `public/assets/models/` (optional Phase 5) |
| `press-machine_7f4de5.glb` | `130,564` B (`128 KB`) | Image resizing | `public/assets/models/press-machine_7f4de5.glb` | `public/assets/models/press-machine_7f4de5.glb` | Staged in `public/assets/models/` (optional Phase 4) |
| `dimensional-doorway.glb` | `208,220` B (`203 KB`) | Format conversion | `public/assets/models/dimensional-doorway.glb` | `public/assets/models/dimensional-doorway.glb` | Staged in `public/assets/models/` (optional Phase 4) |
| `manila-file-folder.glb` | `1,259,696` B (`1.2 MB`) | Shared document character | `public/assets/models/manila-file-folder.glb` | `public/assets/models/manila-file-folder.glb` | Staged in `public/assets/models/` (optional) |
| `office-paper-shredder.glb` | `1,260,540` B (`1.2 MB`) | PDF page deletion | `public/assets/models/office-paper-shredder.glb` | `public/assets/models/office-paper-shredder.glb` | Staged in `public/assets/models/` (optional Phase 5) |
| `scissors.glb` | `1,267,008` B (`1.2 MB`) | Image cropping | `public/assets/models/scissors.glb` | `public/assets/models/scissors.glb` | Staged in `public/assets/models/` (optional Phase 4) |
| `boxing-glove.glb` | `1,384,096` B (`1.3 MB`) | Image compression | `public/assets/models/boxing-glove.glb` | `public/assets/models/boxing-glove.glb` | Active in `CompressionScene` (`/compress-image`) |
| `office-binder.glb` | `1,384,504` B (`1.3 MB`) | Images to PDF | `public/assets/models/office-binder.glb` | `public/assets/models/office-binder.glb` | Staged in `public/assets/models/` (optional Phase 5) |
| `boxer-character.glb` | `1,567,476` B (`1.5 MB`) | Supporting compression character | `public/assets/models/boxer-character.glb` | `public/assets/models/boxer-character.glb` | Staged in `public/assets/models/` (optional) |
| `zippered-pencil-pouch.glb` | `2,398,232` B (`2.3 MB`) | ZIP / archive animation | `public/assets/models/zippered-pencil-pouch.glb` | `public/assets/models/zippered-pencil-pouch.glb` | Staged in `public/assets/models/` (optional Phase 5) |

---

## 2. Location & Loading Rules

- **Location:** All 10 files live in `public/assets/models/*.glb` so Vite copies them to `dist/assets/models/*.glb` and serves them at `/assets/models/*.glb`.
- **Lazy Loading Only:** Never preload all 10 models on homepage load. Load only the model(s) required for the active tool/operation when needed.
- **Session Caching:** Cache loaded GLTF assets in memory per session (`core/asset-loader.ts`) and clone/reuse scene graphs rather than re-fetching `.glb` files across repeated operations.

---

## 3. Animation & Rigging Rules

- **Whole-Object Transforms:** Animate models as whole objects (and procedural Three.js sub-props) using Anime.js v5 timelines (`position`, `rotation`, `scale`, squash-and-stretch, impact/portal effects).
- **No Blender / Embedded Clips Required:** Do not require external Blender rigging or embedded GLB animation tracks.

---

## 4. Caching & Optimization Caveats

- **`public/_headers` Caching Rule:** `public/_headers` sets `Cache-Control: public, max-age=31536000, immutable` on `/assets/*` for hashed Vite bundles, and overrides `/assets/models/*` and `/assets/pdfjs/*` with `Cache-Control: public, max-age=86400, must-revalidate` so unhashed `.glb` and PDF.js static files do not cache immutably for 1 year.
- **Asset Weight & Compression:** Seven of the ten models are `1.2–2.3 MB` each. Before shipping widely to mobile users, evaluate texture resizing or meshopt optimization. Note that **Draco compression** requires a WASM decoder and `'wasm-unsafe-eval'` in `public/_headers` CSP, so avoid Draco unless explicitly approved.
