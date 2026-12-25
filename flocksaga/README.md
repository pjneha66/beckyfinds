# ChronoFlock by Movies Flock

The public Worker is https://flocksaga.prahabrowser.workers.dev/ and its editor is at /#/admin.

- Start at src/main.tsx, src/Chrono.tsx, src/chrono.css and src/Studio.tsx. Hash routes use stable franchise and sheet IDs.
- src/sheets.ts and scripts/chronoflock.ts convert data-source/arrow.xlsx and data-source/mcu.xlsx to public/library.json. Run node --import tsx scripts/chronoflock.ts after replacing a workbook. Keep every nonblank cell and source order. Never infer missing values.
- worker.js serves the seed until the first admin publication. Later deployments keep the Durable Object catalog. Uploading a sheet appends tabs to the draft. The draft is in memory until published. The library limit is 1.9 MB of JSON. Progress is per row and browser.
- Use the ADMIN_KEY value from the private .dev.vars file. Never commit it. Rotate it with Wrangler secret put and update the local file.
- Run npm test, npm run build, then npx wrangler@4 dev --port 8766 for full local testing. Run E2E_BASE_URL=http://127.0.0.1:8766 npm run test:e2e. Vite alone previews the seed without publishing.
- Consult graphify-out/graph.json before browsing and refresh with graphify update . after code changes. Use RTK, Mac token-saver and bounded local PJWARS checks. Avoid new dependencies or unnecessary changes.

## Legacy FlockSaga notes

The following notes apply to the retained previous implementation and its tests. The new reader and editor above supersede its navigation, local catalog and publishing model.

# FlockSaga · ChronoFlock

**Every Universe. Every Timeline. In Order.**

FlockSaga is a premium, data-driven entertainment chronology platform by **Movies Flock**, powered by the **ChronoFlock** franchise engine. Arrowverse is the first published franchise; the engine is built for unlimited franchises added as data, without code changes.

- **Live catalog:** Arrowverse (from the Team Flocks workbook) plus explicitly marked upcoming franchises with no invented data.
- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + D3.js + React Flow (`@xyflow/react`) + Three.js + IndexedDB/local-first storage + PWA.
- **No paid APIs, no required subscriptions, no server needed** for the static build. Designed to run comfortably on a Mac mini M4 with 16 GB RAM.

---

## Quick start

```bash
cd flocksaga
npm install
npm run dev        # http://127.0.0.1:5188
```

From the repository root, the FreeMilk **Run** button reads `.freemilk/launch.json` and runs `npm --prefix flocksaga run dev` on port **5188**.

```bash
npm run build       # tsc -b && vite build → dist/
npm run preview     # serve dist/ on http://127.0.0.1:4188
npm test            # 22 Vitest unit tests (data audit, progress, imports, engine reuse)
npm run test:e2e    # 9 Playwright E2E tests (needs dev server running + Chromium)
npm run seed:arrowverse   # rebuild src/data/arrowverse.seed.json from the workbook snapshot
npm run posters           # re-fetch credited posters (network required)
npm run typecheck
```

> If `npm install` complains that your global npm cache contains root-owned files, use a project-local cache: `npm_config_cache="$PWD/.npm-cache" npm install`.

---

## What is implemented

### Universal franchise architecture

- Data model for **Franchises, Universes, Continuities, Eras, Timeline modes/orders, Order entries, Works (series/film/comic), Seasons, Episodes, Characters, Crossover events, Relationships, Fractures, Sources, Audit anomalies, Import records, Revisions, Users/profiles, Watch history, Watchlists, Custom timelines**.
- Stable content IDs. One canonical episode record can be referenced by many viewing orders through separate `OrderEntry` records.
- **12 timeline modes supported:** Release, Chronological, Recommended Watch Order, Complete Multiverse Order, Main Canon, Episodic, Essential, Crossover, Character, Custom, Alternate Universe, and Phase/Saga/Era. Each franchise enables only the modes that apply (Arrowverse enables 5 + dedicated Era/Character/Universe views).
- Upcoming franchises (MCU, Star Wars, DCU, Wizarding World, Middle-earth, MonsterVerse, James Bond, Star Trek, X-Men, The Walking Dead, Transformers, Jurassic Park, Fast & Furious, Alien & Predator, Sony Spider-Man Universe) exist only as explicit upcoming records — zero fabricated timelines.
- A second franchise can be created, imported and published entirely from the Admin Dashboard. This is automated in E2E test **“adds a second franchise via CSV import…”**.

### First dataset: Arrowverse

Imported from `data-source/team-flocks-arrowverse-workbook.xlsx` (snapshot of the Team Flocks Google Sheet):

- **Arrowverse Multiverse Order:** 115 rows preserved in order; 101 blank Year cells forward-filled with provenance.
- **Arrowverse Watch Order Only:** 84 rows preserved as a separate order; 71 blank Year cells forward-filled.
- **EPISODIC RELEASE ORDER:** 830 rows in original order; 827 canonical episodes; 3 duplicate-candidate rows linked to existing episodes; 9 missing-metadata rows left null; 1 malformed code preserved raw; 1 missing episode gap flagged.
- 48 works, 49 seasons, 6 universes, 7 continuity nodes, 8 crossover events, 5 orders (Recommended Watch Order, Complete Multiverse Order, Crossover Order, Episodic Release Order, derived Release Order).
- 19 audit anomalies (0 errors, 16 warnings, 3 info) available in the Admin review queue and on Sources & Credits.
- Full report: [`docs/DATA_AUDIT.md`](docs/DATA_AUDIT.md).

### Signature interactive charts

| Chart | Where | What works |
|---|---|---|
| **ChronoRiver** | Timeline Explorer | Multi-track timeline (one track per series; grouped tracks for films/comics/notes), season-coloured blocks, zoom slider + buttons, Ctrl/⌘+scroll zoom, drag-to-pan, track selection, per-series **episode expansion** with click-to-toggle watched cells, dashed crossover connection curves, Chronology ↔ Release-date axis toggle, accessible list alternative. |
| **EarthMatrix** | Multiverse Explorer | React Flow universe graph, clickable nodes, labelled edges (dashed = unconfirmed/editorial), side panel with evidence, source rows, relationships and linked productions, text alternative. |
| **EventChain** | Crossover Explorer | 8 events in order, spoiler-free descriptions, explicit vs derived flags, per-item and whole-event completion, optional tie-ins that never block completion, evidence/source rows. |
| **EraGrid** | Explorer | Entries grouped by franchise era bands in source order with completion bars and entry drawer. |
| **SeasonMatrix** | Explorer | Windowed episode grid (Series, Season, Episode, Title, Airdate, Timeline position, Watch status, Crossover connections), series/season/search filters, hide-watched, next unwatched, full-render accessible option. |
| **CanonTree** | Multiverse Explorer | React Flow continuity tree (main, spin-off, alternate, adjacent, legacy, unclassified) with descriptions and text alternative. |
| **TimeFracture** | Multiverse Explorer | Only source-supported continuity changes: Superman & Lois Season 1 bridge, Season 2+ split, Crisis on Infinite Earths nexus, legacy branch. |
| **HeroJourney** | Explorer / Character pages | Title-level character associations (Superman, Batman, The Flash, Green Arrow) sorted chronologically or by release year, with evidence and explicit data-limit note. |
| **UniversePulse** | My Progress / franchise overview | Overall ring, watched episodes, completed titles, remaining units, progress by era/universe/season, recently watched, continue from next unwatched. |
| **TimelineAtlas** | Atlas | Global React Flow map of franchises → connected universes; upcoming nodes dashed and inactive; text alternative. |
| **3D Multiverse Orbit** | Multiverse Explorer | Optional lazy-loaded Three.js orbit with draggable camera, selectable universe spheres, continuity arcs, WebGL fallback. |

### Pages

Homepage · All Franchises · Franchise Overview · Interactive Timeline Explorer · Watch Orders · Multiverse Explorer · Crossover Explorer · Movie/Work Details · Series Details · Season Details · Episode Details · Character Details · My Watchlist (+ shared links) · My Progress · Custom Timelines (+ shared links) · Global Search · Sources & Credits · Admin Dashboard.

### User features

- Guest mode with IndexedDB persistence (no account required) + optional **local profiles** with independent progress.
- Mark individual episodes, whole ranges, seasons, works or entire events watched; progress persists instantly and survives reload.
- **Continue from the last unwatched entry** (homepage and UniversePulse) — partial ranges resume at the first unwatched episode.
- Watchlist add/remove/mark watched, filter, text export, and **self-contained share links** that work without a server.
- Custom timelines: create blank or copy an existing order, add titles/seasons/episodes, reorder, remove, mark watched, share via self-contained link, import shared timelines.
- Filters by type, universe, era, canon status, season and text query (shared across ChronoRiver, EraGrid and Order List).
- Hide spoilers (profile menu) blurs unwatched episode titles and hides them in episode titles/drawer/event labels; beginner/complete viewing path switch; dark and light themes; reduced-motion override plus `prefers-reduced-motion` support.
- Export/import progress JSON; admin backup/restore includes catalogs and user profiles.
- **Mobile-first layout:** phone-first shell with bottom navigation, bottom-sheet menu, safe-area header, touch-sized episode cards, collapsible Explorer filters, mobile ChronoRiver track cards with episode strips, card-based SeasonMatrix/Season pages and sticky admin tabs — desktop keeps the dense chart and table views.

> Registered accounts: the static build implements optional **local profiles** with full independent progress and portable JSON export/import; it does not claim cloud synchronization. The `UserState` structure is ready for a server sync adapter without changing the UI.

### Admin Dashboard

- **Franchises:** create/edit franchises in-app (status, theme, tagline, era/universe labels, continuity note, featured) with a default primary universe and continuity root; publish/unpublish/upcoming status changes staged in draft.
- **Imports:** Excel/CSV/TSV/JSON file or public Google Sheets URL, sheet selector, column mapping with auto-detection, preview, validation, SHA-256 duplicate-import detection with explicit override, auto-creation of works/eras/seasons/episodes, import history.
- **Orders & entries:** create custom watch orders with any mode key, edit order metadata, add/edit/delete entries, add episode ranges, reorder entries, filter/paginate entries.
- **Lore & crossovers:** add/edit/delete universes, define eras, create EarthMatrix relationships, create/edit crossover events and connect episode/work/optional tie-in items.
- **Content & layout:** edit works metadata, add works, upload authorized posters (data URL, ≤ 2.5 MB) or poster URLs with credit, manage sources, configure each franchise’s visible Explorer charts and default chart.
- **Continuity review:** filter anomalies by severity/status, mark resolved/ignored/reopen with a resolution note.
- **Publish & backups:** preview draft on the real site, publish with revision message, revision history (up to 8 snapshots) restored into draft, export/restore full JSON backups, reset draft to shipped seed.

Full guide: [`docs/ADMINISTRATION.md`](docs/ADMINISTRATION.md).

---

## Data accuracy levels

| Label | Meaning in FlockSaga |
|---|---|
| Officially confirmed | Reserved for data explicitly stated as official; not claimed for editorial workbook placements. |
| Release order | Episode codes, names and airdates from the Episodic Release Order sheet. |
| Curated / editorial | Watch orders, multiverse placements, year bands and event names from the credited workbook. |
| Derived from source | Episodes inferred from workbook range splits; Release Order and Crossover Order. Flagged individually. |
| Unconfirmed / editorial | Editorial continuity groupings for DCEU films, adjacent DC, legacy DC and unspecified continuity; no direct link stated by the workbook. |

Every timeline entry, work, episode, character, universe, relationship, event and anomaly links back to source sheet + row where applicable. Nothing is silently corrected.

---

## Architecture at a glance

```
flocksaga/
  data-source/                 # exact Team Flocks workbook snapshot
  scripts/
    build-seed.ts              # workbook → src/data/arrowverse.seed.json
    fetch-posters.ts           # TVmaze + Wikipedia poster fetch/credits
    generate-icons.mjs         # PWA PNG icons from SVG
  src/
    types.ts                   # universal entity model
    data/
      arrowverse.seed.json     # generated catalog (source-attributed)
      seed.ts                  # seed + upcoming franchise records
      posters.json             # poster manifest + credits
    lib/
      importPipeline.ts        # XLSX/CSV/JSON parsing, mapping, validation, hashing
      arrowverseSeed.ts        # Arrowverse-specific mapping/audit builder
      genericImport.ts         # reusable admin order/episodic import commits
      catalog.ts               # indexes, progress, filtering, search, selectors
      storage.ts               # IndexedDB/localStorage persistence
      share.ts                 # URL-safe payload encoding, download/read helpers
    state/AppStore.tsx         # draft/published catalog, user profiles, actions
    components/                # layout, drawer, windowed order list, UI primitives
      charts/                  # ChronoRiver, EraGrid, SeasonMatrix, EventChain,
                               # EarthMatrix/CanonTree/Atlas, 3D Orbit, TimeFracture,
                               # HeroJourney, UniversePulse
    pages/                     # every visitor page + admin/ modules
    index.css                  # cinematic design system (dark + light)
  public/                      # manifest, service worker, icons, robots, sitemap, posters
  docs/                        # data audit, administration, deployment
  tests/                       # Vitest unit tests + Playwright E2E
```

**Persistence model**

- `flocksaga-chronoflock` IndexedDB database, object store `kv`:
  - `catalog:published:v1` — live catalog shown to visitors.
  - `catalog:draft:v1` — admin working copy + revision snapshots.
  - `user:state:v1` — profiles, per-profile progress, watchlist, history, custom timelines, preferences.
- Falls back to `localStorage` when IndexedDB is unavailable.
- No user data leaves the browser. Catalog backups and progress exports are explicit JSON downloads.

**Performance**

- Heavy routes (Explorer, Multiverse, Crossovers, Atlas, Admin) are lazy-loaded; `three`, `@xyflow/react`, `d3` and `xlsx` stay out of the initial homepage load.
- OrderList and SeasonMatrix virtualize long lists (830 rows / 827 episodes) and offer a full-render accessible alternative.
- ChronoRiver renders aggregated range blocks by default; episode expansion is opt-in per series track.
- Posters are local optimised thumbnails with lazy loading/async decoding and typographic fallbacks.
- Only GET assets are cached by the service worker; posters and hashed assets are cached after first load.

---

## Testing

- **Unit:** `npm test` — 22 tests covering workbook parse counts, source row preservation, airdate conversion, duplicate candidates, malformed code, missing metadata, order separation, crossover derivation, progress/next-up/range logic, filters, search, share encoding, generic order import and a fresh second franchise through the engine.
- **E2E:** 9 Playwright tests (Chromium) covering navigation across every chart/page, audit invariants, guest persistence across reload, range completion, watchlist, search overlay, custom timelines, second-franchise CSV import + duplicate block + publish + rendering, order editor + poster upload + audit resolution + backup export, unpublish/republish, and mobile viewport checks (390×844, no horizontal overflow).
- Report: see test results from `npm test` / `npm run test:e2e`.

---

## Deployment & documentation

- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — local workflow, production build, PWA, Cloudflare deployment, CI, data refresh, troubleshooting.
- [`docs/ADMINISTRATION.md`](docs/ADMINISTRATION.md) — every admin workflow and data rule.
- [`docs/DATA_AUDIT.md`](docs/DATA_AUDIT.md) — full workbook audit and anomaly register.

**About publishing from this repository:** the repository root is a multi-site collection and already serves the Beckyfinds site from its top-level `index.html`. FlockSaga lives in `flocksaga/`; FreeMilk **Run** is wired through `.freemilk/launch.json`, and the included workflow `.github/workflows/deploy-flocksaga.yml` builds `flocksaga/` and deploys it to the Cloudflare Worker `flocksaga` (assets-only). Any static host can serve `flocksaga/dist/` instead. Hash routing means no server rewrite rules are required.

**Poster & data credit:** Arrowverse order data © Team Flocks workbook authors; poster artwork via TVmaze and Wikipedia, displayed for identification with credits in Sources & Credits and `src/data/posters.json`. FlockSaga hosts no media.
