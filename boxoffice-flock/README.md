# Boxoffice Flock

[Open Boxoffice Flock](https://boxoffice-flock.prahabrowser.workers.dev/)

A box-office dashboard for India, the US and the UK. The Cloudflare Worker reads factual figures and indexes from Sacnic and renders them through the Boxoffice Flock interface. Article and comparison pages display attributed figures, posters when available, and a link to the original report.

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The preview uses live upstream data and in-memory storage. On Android shared storage, copy the project source to the app's private temporary directory before installing dependencies because Android shared storage does not allow the symbolic links used by pnpm.

## Deploy

With Wrangler 4 available and authenticated, run `wrangler deploy` in this directory. A SQLite-backed Durable Object stores the most recent successful response for each page. Durable Object alarms refresh the dashboard, navigation pages and search every hour after each is first requested. Individual film, day and record pages refresh on the first request after their snapshot expires. If the source is unavailable, the site displays the previous snapshot with its timestamp. The upstream publication schedule determines when new figures appear.
