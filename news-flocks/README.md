# News Flocks

A standalone news reader for Indian cinema, Hollywood and superheroes. The Cloudflare Worker reads 46 publisher RSS feeds, including [The Direct](https://thedirect.com/rss/). The HTML page combines the three categories and displays the longest text each publisher provides in the RSS entry with attribution. The Direct is pinned above other stories in All News and Superheroes. The page supports headline search and publisher filters. Stories expire 72 hours after publication. Feeds without a usable publication date cannot display those entries.

Use **Read article overview** on The Direct stories for a longer, AI-written account based on the public source article. The main feed displays the text included by each publisher in RSS.

## Create a post

Use **Create post** on a story to preview and download a 1080 × 1080 Movies Flock PNG with its RSS headline, summary, image and publisher attribution. Enter a word or phrase and choose **Ask AI** to request specific wording in a post summary or article overview. The post summary can also be edited before export. Workers AI drafts a summary from the RSS article text or the public article for The Direct. The editor falls back to a sentence from the story if inference is unavailable. Stories without a usable image use a branded background.

## Run locally

From the repository root:

```sh
cd news-flocks
npx wrangler dev
```

Open the local URL Wrangler prints. Use the Worker URL to see live headlines.

## Deploy

```sh
cd news-flocks
npx wrangler login
npx wrangler deploy
```

Wrangler publishes the site and API together and prints the Worker URL. For Cloudflare's Git integration, select the BeckyFinds repository and set the root directory to `news-flocks` and the deploy command to `npx wrangler deploy`.

## Feeds

Edit `feeds.json` to add or update a publisher. Its category must be `Indian Cinema`, `Hollywood` or `Superheroes`. The three category endpoints are `/api/news/india`, `/api/news/hollywood`, and `/api/news/superheroes`. The Worker caches successful results for up to ten minutes and retries partially unavailable feeds after a shorter cache period. A publisher can temporarily fail without hiding headlines from other publishers.
