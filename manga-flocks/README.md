# Manga Flocks

Manga Flocks is a Cloudflare Workers site for browsing Comix. It shows the public Popular and Latest shelves, searches those shelves, and saves Comix titles locally on the current browser. Comix chapter pages are currently unavailable in the web interface.

The Worker retains the existing MangaDex, WeebCentral, and WEBTOON endpoints for compatibility.

Scanlation group leaders can contact the BeckyFinds repository maintainer to request removal. Set the Worker’s `MANGADEX_BLOCKED_GROUPS` variable to comma-separated MangaDex group IDs to remove their chapters from both listing and playback.

```sh
cd manga-flocks
npx wrangler dev
npx wrangler deploy
```
