# Architecture

Next.js App Router exports the app shell and scripture navigation to static HTML. Tailwind styles the mobile-first layout. Each imported chapter is a separate JSON asset so readers only fetch the chapter they open. The catalog preserves source volume order, source chapter labels and source links. Dutt passages use corpus positions because the aligned dataset does not supply per-passage printed verse numbers.

The reader uses a stable scripture path with chapter and passage query parameters. Changing the interface locale preserves those parameters. Zustand stores preferences and the in-session media selection. Dexie stores reading progress, bookmarks and Jaap sessions in IndexedDB. Settings can export or clear personal records. The service worker caches the shell by build and leaves user-downloaded chapter assets in a separate cache. The download cache can be cleared independently.

Cloudflare Workers Static Assets serves the export. The Worker has an AI binding reserved for the optional Granth Guide. Current public features use local data and the browser's narration. Device audio uses a local object URL and remote recordings stream from Wikimedia Commons.

## Content shape

The versioned inputs generate a per-scripture catalog and per-chapter JSON. Each catalog entry has an ID, group, source chapter label, source URL and count. Each chapter contains original text and a language-keyed translation map where licensed. Files are validated before publication. The importer refuses to overwrite files that differ from the proposed import.
