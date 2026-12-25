# GracePath — agent guide

GracePath is a static-export Next.js PWA at `gracepath/`: Bible reading (`WEB`/`KJV`), prayers and the Rosary, the Jesus Prayer, listening, explore/search, an optional Cloudflare Workers AI Bible Guide, and local notes.

## Start here

- `src/app/layout.tsx` → `components/AppShell.tsx` — app shell, header pencil for Notes, sidebar, mobile nav, audio mini player.
- `src/app/page.tsx` — home: verse of the day, devotional, quick paths, routine preview.
- `src/app/{bible,pray,listen,explore,settings}/` — feature routes; `src/app/{journal,routine,meditation,calendar,devotional,...}/` — smaller flows.
- `src/stores/useGraceStore.ts` — one persisted Zustand store (`gracepath-storage-v1`): bookmarks, highlights, verse notes, journal, routine checks, notes pad, prayer progress and preferences.
- `src/data/` — Bible books/chapters, prayers, Rosary mysteries, devotionals, calendar, learning content, types.
- `src/lib/` — `tts.ts` (Web Speech), `audioPlayer.ts` (Wikimedia MP3s), `pads.ts` (Web Audio pads), `search.ts` (MiniSearch + RAG context).
- `worker/src/index.ts` — AI Bible Guide / devotional API on Cloudflare Workers AI.
- `public/` — Bible JSON, icons, fonts, `sw.js` (precached offline shell); `scripts/deploy-site.mjs` uploads `out/` + `worker/.dist` to the `gracepath` Worker.

## Invariants

- User data stays on the device in localStorage. Never send bookmarks, highlights, notes, journal, or routine state to a server; only an AI question the user explicitly allows goes to the Worker.
- The app is neutral on church tradition: do not reintroduce a denomination/tradition selector or labels such as “All Christians”, “Catholic”, or “Protestant”.
- The Next app is a static export (`output: "export"`); it has no API routes. AI calls go straight to the Worker.
- Themes are the warm manuscript tokens in `globals.css` (light, sepia, dark); the Notes pad has its own paper tokens. Keep both theme sets complete.

## Knowledge graph

`graphify-out/graph.json` maps 404 nodes and 730 edges in 21 communities (built from `gracepath/`; `public/` is excluded by `.graphifyignore`). Open `graphify-out/graph.html`, or read `graphify-out/GRAPH_REPORT.md`.

Query from the repository root:

```bash
graphify query "how does audio playback flow from Listen to the mini player?"
graphify explain "useGraceStore"
graphify callers playSacredTrack
graphify path "BiblePage" "useGraceStore"
```

God nodes: `useGraceStore` (34 edges), `react` (29), `lucide-react` (22), `speakText()` (18), `compilerOptions` (16), `ListenPage()` (14), `AppShell()` (12), `NotePad()` (9).

After changing source, rebuild the graph with `/graphify gracepath --update` (or `/graphify gracepath` for a full rebuild).
