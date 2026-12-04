# FlockPie

FlockPie is a film and series discovery site with two independent pies. The audience pie uses verdict counts imported with the public community MocTale Stremio add-on. Catalog shelves and search also use that feed, which may be slow to wake after inactivity. The homepage has a snapshot of the same catalog so visitors can browse while it loads.

FlockPie community votes and optional reviews are separate. Changing a verdict replaces the previous vote for that title and browser. The watchlist and the anonymous voting key are stored in the browser. Reviews and votes are stored in one SQLite-backed Cloudflare Durable Object per title.

Use **Create post** to preview an editable 1080 × 1080 Movies Flock PNG with title artwork, a caption, and the audience pie. If publisher artwork fails, the Worker checks alternate image hosts and can match a poster by exact title and year.

## Run and deploy

```sh
cd flockpie
npx wrangler dev
npx wrangler deploy
```

The Worker serves the static site, catalog search and details, and community voting. Wrangler creates the voting namespace using the migration in `wrangler.toml`.
