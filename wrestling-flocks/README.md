# Wrestling Flocks

A standalone professional wrestling RSS reader from BeckyFinds. Browse WWE, AEW and ROH, TNA, NJPW, and other coverage. Stories expire 72 hours after publication. The feed displays text and images supplied by publishers.

## Create a post

Choose **Create post** on any story to preview a 1080 × 1080 Wrestling Flocks PNG. Cloudflare Workers AI drafts a summary from the story text. You can edit the draft or enter a word or phrase and select **Ask AI** before downloading. Post images use the publisher's RSS image where available, with the publisher credited below the photo.

## Run and deploy

From the repository root:

```sh
cd wrestling-flocks
npx wrangler dev
npx wrangler deploy
```

The Worker serves the website and the RSS aggregation, image and summary endpoints. The Cloudflare account needs access to Workers AI. Edit `feeds.json` to manage publishers.
