# FlockSaga Admin Dashboard — Administration Guide

The Admin Dashboard is a local-first content management system for the ChronoFlock engine. It lives at `#/admin` and requires no separate server or build step. All edits happen in the **draft catalog**, can be previewed on the real site, and become live only when you **publish**.

> **Local-first note:** admin state is stored in this browser’s IndexedDB. It is not shared between browsers or devices automatically. Use **Preview, publish & backups → Export full backup** to move the entire admin state (published catalog, draft and user profiles) and restore it elsewhere. There is no server-side login; treat access to this browser profile as admin access.

---

## 1. Data model you are editing

| Entity | Purpose |
|---|---|
| `Franchise` | Top-level brand entry: slug, name, theme accents, status (`published`, `draft`, `unpublished`, `upcoming`), featured flag, era/universe labels, continuity note, enabled `modes`, `chartConfig`, source IDs, cover work IDs. |
| `Universe` | Earth/continuity node for EarthMatrix and 3D Orbit: kind, colour, description, certainty, evidence, source refs, orbit `(x, y, z)`. |
| `Continuity` | CanonTree node: root/main/spin-off/alternate/adjacent/legacy/unclassified branch, optional universe link, parent link, certainty, evidence. |
| `Era` | Franchise-specific band (Year bands, Phases, Chapters, Eras…). Order + source refs. |
| `Work` | A series, film or comic. Stable ID, kind, title, title variations, universe, canon status, certainty, episode-data status, poster URL/credit, flags, notes, source refs. |
| `Season` | Season record for a series work. `universeId` override supports cases like Superman & Lois Seasons 2–4 being on a separate Earth. |
| `Episode` | Canonical episode: work, season, episode number, title (nullable), airdate (nullable), raw code, sourceRows[], alternateTitles[], flags. |
| `WatchOrder` | An ordered list of `OrderEntry` items: recommended, complete multiverse, episodic, release, crossover, or custom. Keeps source sheet, order kind, level, certainty and notes. |
| `OrderEntry` | Position within one order: entry kind, raw title/type, season/episode/issue ranges, optional episodeId, year/era, universe override, note, source sheet + row, certainty, flags. |
| `CrossoverEvent` | Ordered event with spoiler-free description, prerequisites, evidence and `items` (episode or work, explicit/derived, optional flag, source refs). |
| `Relationship` / `Fracture` | EarthMatrix edges; TimeFracture continuity changes. |
| `Source` / `ImportRecord` / `AuditAnomaly` / `Revision` | Provenance, duplicate-import history, review queue and publish snapshots. |
| `UserState` | Active profile, local profiles, per-profile progress (watched episodes, watched works, watchlist, history, custom timelines) and global preferences. |

`OrderEntry` records are the only place an episode's position lives. The same episode record can be referenced by 5 orders without duplication.

---

## 2. Draft → Preview → Publish

1. **Draft** is the catalog you edit. Header chips show whether the draft matches the live catalog.
2. **Preview draft on site** turns on preview mode: the visitor pages render the draft catalog, including unpublished/draft franchises, with a gold preview banner. Exit preview from the banner, header popover, or Admin.
3. **Publish draft to live catalog** in *Preview, publish & backups*:
   - copies draft → published,
   - updates `updatedAt` on published franchises,
   - stores a revision snapshot (up to 8) with your revision message,
   - clears preview mode.
4. **Revisions** can be restored into the draft for review and then published. Restoring does not change the live catalog until you publish.
5. **Reset draft to shipped seed** replaces only the draft with the original Arrowverse seed. The live catalog stays unchanged until you publish.

Unpublishing a franchise sets its draft status to `unpublished`; it stays visible to visitors until you publish. Publishing with franchises still in `draft`/`unpublished` shows a confirmation listing them.

---

## 3. Tabs in detail

### 3.1 Overview

- KPIs for franchises, orders, works/episodes and open audit flags.
- Draft vs published metric table with differences highlighted.
- Five-step workflow checklist linking to tabs.
- Recent revisions and imports.

### 3.2 Franchises

- **Create** a franchise with name, optional slug, short name, tagline, description, accent colours, card tint, era label, universe label, continuity note, featured flag.
  - New franchises start as **draft** and automatically receive a default **primary universe** (`Main Continuity`) and a continuity root + main branch so import and EarthMatrix work immediately.
- **Edit** any franchise via the pencil button.
- **Status buttons** stage `published`, `unpublished`, or `upcoming` in the draft.
- **Delete** removes the franchise and its universes, continuities, eras, works, seasons, episodes, characters, events, relationships, fractures, orders, anomalies and import records from the draft.
- New franchises appear to visitors only after publishing and while status is `published`. `upcoming` franchises appear as explicit placeholders with no fabricated timelines.

### 3.3 Orders & entries

- Pick a franchise and an existing order, or create one:
  - name, mode key (one of the 12 standard keys), order kind (custom/curated/derived/reference/episodic), level (beginner/complete/reference), description.
  - If the chosen mode key is already linked to another order, the UI asks before re-linking that mode to the new order. The previous order remains in the catalog but is no longer exposed via that mode.
- Editing the selected order's name/description/level/kind/certainty updates both the order and its mode configuration label/description/level.
- **Add entry / episode range** opens the entry editor:
  - Entry kinds: episode range, single episode, season range, whole season, whole work, comic issue range, editorial note.
  - Choose a work (raw title is auto-filled), override the raw title/type label if needed, season start/end, episode start/end, issue start/end, raw range label (auto-generated if blank), year/era label, era link, universe override, certainty, note.
  - Single-episode entries resolve `episodeId` when a canonical episode exists (`workId-sXXeYY`).
  - Entries added manually get `sourceSheet: 'Admin edit'`, `sourceRow: 0`, flag `ADMIN_ADDED`.
- **Edit** any entry; source reference is preserved. **Delete** removes it after confirmation.
- **Reorder** with up/down arrows; positions are renumbered immediately.
- Entries are paginated (50 per page) and filterable by title/label/note/row.
- Adding a whole-work entry for a series with episode data will cover all canonical episodes for that work in progress calculation; use season/episode ranges for narrower coverage.

### 3.4 Imports

Supports:
- `.xlsx` / `.xls` workbooks,
- `.csv` / `.tsv` text files,
- `.json` arrays of row objects (or `{ "rows": [...] }`),
- **Google Sheets** via public URL (FlockSaga fetches the `.xlsx` export directly from Google in the browser; the sheet must be shared as “Anyone with the link”).

Workflow:
1. Choose target franchise and data shape:
   - **Timeline order:** maps to Year/Era, Title, Series/Film, Episode Numbers, Notes.
   - **Episodic release rows:** maps to #, Series, Episode, Name, Original Air Date, Source.
2. Load the file or Google Sheet. The workbook’s sheets appear in a selector.
3. Map columns. FlockSaga auto-detects by header aliases; override any mapping manually.
4. Review validation:
   - blocking mapping issues (required fields, empty sheet),
   - row-level notes (missing titles/series, unparseable episode codes, unparsed airdates, unparsed range labels, missing year).
5. Preview first 6 mapped rows.
6. **Commit import to draft**. The engine then:
   - ensures the primary universe and an admin import source exist,
   - auto-creates/match works: season titles map to existing/new series works; film/comic types create film/comic works; other titles match existing works or create new ones,
   - auto-creates eras for unseen year labels,
   - for episodic imports: parses `SxxEyy`, creates/reuses canonical episodes and seasons, refuses to duplicate an existing episode ID (reuses it and records the row in `sourceRows`),
   - creates a new `WatchOrder` and a mode configuration. The default mode choice is **New custom mode** with a unique key (`custom-…`) so existing mode links are never replaced. You may instead choose a standard mode key.
   - appends an `ImportRecord` with summary, hash, source name/URL.

**Duplicate-import prevention:** each import hashes `(franchise, kind, sheet name, mapping, mapped rows)` with SHA-256. If a record with the same hash exists for that franchise and kind, the Commit button is disabled until **“Import anyway and create a new order”** is ticked. Changing the mapping/sheet/franchise changes the hash.

**Notes & limits:**
- Order imports do not invent episode records. If an imported order references a series without episode rows, it remains a work/range entry; episode-level coverage requires an episodic import.
- For season-title rows like `Series (Season 1 - 4)`, the work is matched/created under the series base name and the raw title is stored in `titleVariants`.
- Re-importing identical episodic data links new order entries to existing canonical episodes rather than duplicating them.
- Google Sheets fetch depends on CORS and public sharing. If it fails, download the sheet as `.xlsx` and use the file loader.
- Imported rows keep their spreadsheet row numbers as `sourceRow`; `sourceSheet` is the sheet name at import time.

### 3.5 Lore & crossovers

- **Universes:** add/edit/delete universe nodes with name, short name, kind, certainty, accent colour, orbit coordinates, description and one-per-line evidence. Must be unique per franchise for clean EarthMatrix behaviour. Deleting a universe removes related relationships/fractures and reassigns orphaned works to the first remaining universe of that franchise.
- **Eras:** view and delete eras, add new ones by name and optional description. Imported order rows auto-create eras.
- **EarthMatrix relationships:** add/delete edges between two universes with type (`bridge`, `split`, `alternate`, `legacy`, `disputed`, `crossover`), label, description and certainty.
- **Crossover events:**
  - Create an event with name, optional era label and spoiler-free description.
  - Select an event to edit name, era, certainty, description and source/editor note.
  - Connect viewing-order items: choose a work, then either a **single episode** (from canonical episode records) or a **whole work / tie-in**, set evidence status `explicit`/`derived`, and optionally mark it as an **optional tie-in** (does not block completion). Duplicate connections are rejected. Each item gets a source reference (`src-admin-import`, note "Connected in Admin Dashboard").
  - Remove items with ×.
- TimeFracture data is seeded and read-only in the Admin UI; create related relationships/events as needed or extend the JSON backup if you need custom fracture entries.

### 3.6 Content & layout

- **Works:** filter and select any work of the franchise, edit title, kind, universe, canon status, certainty, year start/end, notes and optional administrator summary. **New work mode** lets you add a work directly to the draft (flag `ADMIN_ADDED`). Deleting a work removes its season/episode records and leaves order entries pointing at a missing work until you edit them.
- **Posters:**
  - Upload an image file (PNG/JPG/WebP/SVG, ≤ 2.5 MB). It is embedded as a data URL in the work record and catalog backup. Use artwork you are authorized to publish.
  - Or provide a poster URL + credit/rights note.
  - Removing a poster reverts the UI to the typographic fallback.
  - Credits appear on work detail pages and in backup data. Seed artwork credits live in `src/data/posters.json` and the Sources & Credits page.
- **Explorer chart layout:** choose which of the 10 chart tabs are visible in the franchise’s Explorer (ChronoRiver, Order List, EraGrid, SeasonMatrix, EventChain, EarthMatrix, CanonTree, TimeFracture, HeroJourney, UniversePulse) and the default chart. Save writes `franchise.chartConfig`. Direct links and dedicated pages (Multiverse, Crossovers, My Progress) still work for hidden charts. At least one chart must stay visible.
- **Sources:** add/edit/delete source records (title, publisher, kind, URL, license/attribution note, notes). New sources are attached to the selected franchise. Deleting a source leaves existing source IDs in rows; they render without metadata.

### 3.7 Continuity review

- Shows audit anomalies from the draft with filters: severity (`error`, `warning`, `info`) and status (`open`, `resolved`, `ignored`, `all`).
- Actions:
  - **Mark resolved** / **Ignore** opens a prompt for an optional resolution note; confirming without text stores an automatic note with the date.
  - **Reopen** clears the resolution note and sets status `open`.
- Actions change only anomaly status/notes in the draft. They never modify source cells, episodes or timeline entries. Anomalies persist through publish so the Sources & Credits page reflects your review state.

### 3.8 Preview, publish & backups

- **Publish draft to live catalog:** revision message field, live/draft counts, warning for non-published franchises, preview toggle.
- **Export full backup:** downloads `flocksaga-backup-YYYY-MM-DD.json` with format `flocksaga-backup` v1: `published`, `draft` (including revisions), `user` (profiles, progress, watchlists, custom timelines, preferences).
- **Restore backup file:** replaces published catalog, draft and user state in this browser after validation. Use with care; it is a full restore.
- **Reset draft to shipped seed:** resets draft catalog to the shipped Arrowverse seed (uploaded posters, admin-created data and draft-only edits are lost) while leaving the live catalog untouched until you publish.
- **Revision history:** list of snapshots (newest first, max 8) with time, message and summary. **Restore to draft** loads a snapshot into the draft (revisions list preserved); preview, then publish.
- **Live snapshot:** timestamp and counts of the currently published catalog.

---

## 4. User data & admin data are separate

- Admin backups include both catalogs **and** user data; progress exports include only `UserState` (`flocksaga-progress` v1).
- Preview mode does not alter user progress. Watched state is keyed by canonical episode ID / work ID, so editing orders or importing new orders does not erase progress.
- Deleting a work or episode in Admin does not delete corresponding entries from user watch maps immediately; orphan keys are ignored in progress calculations. Exporting/importing user data keeps them until reset.

---

## 5. Adding a second published franchise — checklist

1. **Franchises** → create the franchise (status draft). A primary universe and continuity root are created.
2. **Imports** → choose it as target; import an order or episodic sheet. Use “New custom mode” unless you deliberately want to use a standard mode key. Confirm validation, commit.
3. Repeat imports for other sheets/orders (e.g., recommended order + episodic data). Identical imports are blocked by hash; different sheets/mappings produce different hashes.
4. **Lore & crossovers** → add eras/universes/relationships/crossovers if needed.
5. **Content & layout** → adjust works, upload posters, set visible charts/default chart.
6. **Continuity review** → resolve/ignore flags.
7. **Franchises** → click **Publish** on the new franchise row (this is a draft status change).
8. **Preview, publish & backups** → preview if desired, then publish with a revision message.
9. Visit **Franchises**, the new franchise overview, Explorer, Watch Orders and Multiverse — all use the same engine. (Automated E2E test “adds a second franchise via CSV import…” verifies this path.)

---

## 6. Known limits & design choices

- **Admin access:** local browser only, no login. Put the published site behind your own access control if admin access must be restricted; the Admin page itself is a client-side tool and edits only the local browser catalog unless the catalog is published from that browser.
- **Local profiles vs cloud accounts:** profiles are local and exportable; there is no cloud auth/sync in the static build.
- **Fuzzy duplicate detection:** duplicate-import detection is exact-content based. Slightly edited sheets will import as new; the editor will not guess.
- **Auto-created works:** imports create placeholder works with `certainty: editorial`, `canonStatus: main` and the franchise’s primary universe. Edit metadata/poster/notes afterwards.
- **Poster storage:** uploaded posters increase IndexedDB and draft/revision backup size. Keep uploads under 2.5 MB and prefer compressed images.
- **CSV date parsing:** ISO dates (`YYYY-MM-DD`), US slash dates (`M/D/YYYY`), and Excel serials are recognized. Unrecognized date text is preserved on the row but `airDate` becomes null and an `UNPARSED_AIR_DATE` issue is reported.
