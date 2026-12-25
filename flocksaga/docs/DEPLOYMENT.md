# FlockSaga Deployment & Development Guide

## 1. Requirements

- macOS (developed on Apple Silicon; runs comfortably on a Mac mini M4 with 16 GB RAM), Linux, or Windows with Node.js.
- **Node.js 22+** and **npm 10+** (project verified with Node 22.23.2 and npm 10.9.8).
- Optional for E2E tests: Playwright Chromium. If the cached browser version does not match `@playwright/test`, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an installed Chromium/headless-shell binary.
- No database server, Docker, paid API or API key is required for the static site.

---

## 2. Local development

```bash
cd flocksaga
npm install
npm run dev
```

- Dev server: **http://127.0.0.1:5188** (fixed port in `package.json`).
- If npm’s global cache is root-owned: `npm_config_cache="$PWD/.npm-cache" npm install`.
- From the repository root, FreeMilk’s **Run** uses `.freemilk/launch.json`:

```json
{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "FlockSaga (ChronoFlock)",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["--prefix", "flocksaga", "run", "dev"],
      "port": 5188
    }
  ]
}
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on port 5188 |
| `npm run build` | `tsc -b` type-check + Vite production build → `dist/` |
| `npm run preview` | Serve built `dist/` on port 4188 |
| `npm run typecheck` | TypeScript only |
| `npm test` | Vitest unit tests (`tests/*.test.ts`) |
| `npm run test:e2e` | Playwright tests (`tests/e2e/app.spec.ts`). Requires the dev server running; override base URL with `E2E_BASE_URL`. |
| `npm run seed:arrowverse` | Rebuild `src/data/arrowverse.seed.json` from `data-source/team-flocks-arrowverse-workbook.xlsx` (or `ARROWVERSE_WORKBOOK`). Use `node --import tsx scripts/build-seed.ts` if `tsx` IPC is blocked by a sandbox. |
| `npm run posters` | Re-fetch poster artwork from TVmaze/Wikipedia and update `src/data/posters.json` + `public/posters/`. Supports `--films-only`. Requires network. |

---

## 3. Production build

```bash
cd flocksaga
npm run build
npm run preview     # http://127.0.0.1:4188
```

Output is a static SPA in `flocksaga/dist/`:

- `index.html` uses relative asset URLs (`base: './'`).
- Routing is hash-based (`/#/franchise/arrowverse/explorer`), so every page loads from `index.html` on any static host without rewrite rules.
- `public/` is copied into `dist/`: manifest, service worker, icons, robots, sitemap, posters, plus the generated seed assets.
- The service worker registers only in production builds. It precaches the app shell and runtime-caches hashed assets/posters; navigation is network-first with cached shell fallback.
- Fonts are bundled via `@fontsource` packages; no external font CDN is needed at runtime.
- Code splitting: Explorer, Multiverse, Crossovers, Atlas and Admin routes are lazy-loaded. Charts (`d3`, `@xyflow/react`, `three`) and Admin (`xlsx`) load only when needed.

### Bundle notes

- Main app chunk includes the 827-episode Arrowverse catalog and shared UI. The build may print a chunk-size warning for the main catalog chunk; it is a warning, not an error. Gzip transfer is around 250 KB for the main chunk and 190 KB for the chart chunk.
- Uploaded posters are stored inside the browser catalog, not in `dist/`.

---

## 4. Hosting

### 4.1 FreeMilk Run vs Publish in this repository

The repository root is a multi-site collection (Beckyfinds, GracePath, etc.) and already has a top-level `index.html` for Beckyfinds. That is why FlockSaga lives in `flocksaga/` and uses `.freemilk/launch.json` for **Run**.

- **Run** starts FlockSaga at `http://localhost:5188` from the repository root via the launch file.
- FreeMilk **Publish** in Project Details decides by what the *repository root* holds. With a top-level `index.html` and no top-level `package.json` build script, FreeMilk would publish the plain root site (Beckyfinds), not `flocksaga/dist`. To publish FlockSaga online from this repo, use the included Cloudflare workflow or any static host pointed at `flocksaga/dist/`; alternatively publish FlockSaga as its own project with `flocksaga/dist` as the site root.

### 4.2 Cloudflare Worker (included workflow)

Files:
- `flocksaga/wrangler.toml` — Worker `flocksaga`, assets directory `./dist`, SPA fallback.
- `.github/workflows/deploy-flocksaga.yml` — on pushes touching `flocksaga/**` or the workflow (or manual dispatch):
  1. checkout, Node 22, `npm ci` (lockfile first) or `npm install` fallback,
  2. `npm test`, `npm run build`,
  3. skip with a warning if `CLOUDFLARE_API_TOKEN` is missing,
  4. `npx wrangler@4 deploy` in `flocksaga/` using `CLOUDFLARE_ACCOUNT_ID` (same account id as the existing Beckyfinds deployment) and the repository secret `CLOUDFLARE_API_TOKEN` (Edit Cloudflare Workers token for the account owning `prahabrowser`).

Expected URL: `https://flocksaga.prahabrowser.workers.dev/` (canonical/OG URLs in `index.html`, `robots.txt` and `sitemap.xml` use this host; update them if you use a different Worker/domain).

### 4.3 Any static host

Upload the contents of `flocksaga/dist/` to Cloudflare Pages, Netlify, Vercel, GitHub Pages, S3+CloudFront, nginx, etc. Because routes use hash fragments, no SPA rewrite rules are needed. If you later switch to clean paths, add a fallback to `index.html`.

### 4.4 PWA

- Manifest: `public/manifest.webmanifest` with icons 192/512, shortcuts to Explorer, Watch Orders and Progress.
- Icons: `public/icons/icon.svg`, `icon-192.png`, `icon-512.png` (generated from the SVG by `scripts/generate-icons.mjs`).
- Service worker: `public/sw.js`. Requires HTTPS (or localhost). Cache name `flocksaga-chronoflock-v1`; bump it when changing caching strategy.
- Data is local to every browser: visitors see the seed/admin-published catalog compiled into the build, and their progress is stored in their own IndexedDB. Admin changes made in one browser are **not** automatically pushed to other visitors — the catalog is bundled at build time. To roll catalog changes out to all visitors, export the backup/publish workflow or commit the updated seed JSON (`src/data/arrowverse.seed.json`) and redeploy. Admin edits persist in the admin’s browser for local preview/personal use.

> Important deployment nuance: because FlockSaga is a static, serverless build, publishing from the Admin Dashboard updates the live preview/catalog in that browser; to ship those catalog changes to every visitor, the generated/updated catalog must be included in the deployed bundle (for seeded Arrowverse changes, run `npm run seed:arrowverse` and commit the JSON; for admin-built catalog changes, use the admin backup and/or export the draft as the next seed). The current build does not include a remote database.

---

## 5. Data refresh workflow

1. Open the public Google Sheet and download it as `.xlsx`.
2. Replace `flocksaga/data-source/team-flocks-arrowverse-workbook.xlsx`.
3. `cd flocksaga && npm run seed:arrowverse`
4. Inspect printed counts and `catalog.anomalies` in `src/data/arrowverse.seed.json` or the Sources & Credits page.
5. Update `src/lib/arrowverseSeed.ts` only if the workbook's structure/mappings genuinely changed; the parser already matches sheets by header aliases and names.
6. `npm test` — unit tests assert exact counts; update tests intentionally if the new workbook data legitimately changed counts.
7. `npm run build`, then commit and push (workflow deploys).

Poster refresh: `npm run posters` (needs network; Wikimedia may rate-limit — script retries with backoff; use `--films-only` to retry films). Poster files are optimised with `sips -Z 700` on macOS.

---

## 6. Configuration & environment variables

No runtime env vars are required. Optional variables used by scripts/tests:

| Variable | Scope | Purpose |
|---|---|---|
| `ARROWVERSE_WORKBOOK` | seed script | Absolute/relative path to an alternate workbook file. |
| `PLAYWRIGHT_CHROMIUM_EXECUTABLE` | Playwright | Path to an installed Chromium/headless-shell binary if the default download is missing. |
| `E2E_BASE_URL` | Playwright | Override default `http://127.0.0.1:5188`. |

No API keys are needed for the app. The Admin Google Sheets loader fetches public export URLs directly from the browser; no token is stored.

---

## 7. Testing locally

```bash
cd flocksaga
npm test                                   # unit tests (no network)
npm run dev &                              # or use FreeMilk Run
PLAYWRIGHT_CHROMIUM_EXECUTABLE="/path/to/chrome-headless-shell" npm run test:e2e
```

On macOS, Chromium launch may need to run outside a restrictive sandbox (Mach port registration). On this Mac the working binary was:

```
/Volumes/PJ DRIVE/Users/poshstudio/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell
```

`playwright.config.ts` uses that path as a fallback if `PLAYWRIGHT_CHROMIUM_EXECUTABLE` is not set. Tests cover every route for console errors, seed invariants, persistence, range completion, watchlist, search overlay, custom timelines, second-franchise CSV import + duplicate detection + publish, order editing, poster upload, audit resolution, backup export, unpublish/republish and 390×844 mobile overflow checks.

---

## 8. Innovation / maintenance notes

- The engine is data-driven: adding a franchise needs only Admin actions (or seed JSON changes), not new page/chart code.
- When extending the schema, bump `Catalog.schemaVersion` and add a migration or storage key bump (`catalog:published:v1` etc.).
- Service worker updates: changing `CACHE` constant invalidates old caches on activate; navigation is network-first so a deployed update is picked up on reload.
- Revisions are capped at 8 snapshots inside the draft. Large poster data URLs increase snapshot/backup sizes.
- Admin backups include user profiles and progress; treat exported backup JSON as personal data.

---

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| `npm install` EPERM cache error | Use `npm_config_cache="$PWD/.npm-cache" npm install`. |
| `tsx` EPERM `listen ... .pipe` | Use `node --import tsx scripts/build-seed.ts` instead of `npm run seed:arrowverse`. |
| Playwright “Executable doesn't exist” | Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an installed Chromium headless-shell path (see §7). |
| Chromium fails with `bootstrap_check_in ... Permission denied` | Run the test command outside the sandbox (in FreeMilk, allow the bash/unconfined request) or in your own terminal. |
| Google Sheets import fails | Ensure the sheet is shared as “Anyone with the link”; if browser/CORS blocks it, download `.xlsx` and upload via File. |
| Poster import fails | Use an image under 2.5 MB; prefer compressed JPG/WebP. |
| Admin changes disappear | They are stored per browser origin in IndexedDB. Use the same URL/origin (and not private browsing), and export backups. |
| Changes not visible to visitors | Admin edits are local draft/published data; for global deployment rebuild from updated seed JSON or add a server-backed catalog (see §4.4 note). |
| Service worker serves old version | Hard reload, or bump `CACHE` in `public/sw.js` and redeploy. |
| Port 5188 in use | Stop the other process or change the port in `package.json`, `.freemilk/launch.json`, and docs. |
