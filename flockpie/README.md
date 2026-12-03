# FlockPie

FlockPie is an independent film and series discovery site. Browse curated shelves, search the Cinemeta catalog, and open a title to see its audience pie. The chart displays the share of real votes across Essential, Worth watching, Mixed and Pass.

Guests can vote and optionally publish a short review. Changing a verdict replaces the previous vote for the same title and browser. The watchlist and the anonymous voting key are kept in that browser. Reviews and aggregate votes are stored in a SQLite-backed Cloudflare Durable Object for each title.

## Local and Cloudflare setup

```sh
cd flockpie
npx wrangler dev
npx wrangler deploy
```

The Worker serves the static site, Cinemeta search and detail endpoints, and the audience voting API. Wrangler creates the voting namespace with the migration in `wrangler.toml`. The starter shelves live in `public/catalog.json`.
