# Cloudflare Workers deployment

Live site: [Moksha Flocks](https://moksha-flocks.prahabrowser.workers.dev/en/).

The build produces the Workers Static Assets directory in `out/`. Use `pnpm build` followed by `wrangler deploy` on a host supported by Wrangler. The `wrangler.toml` declares the Static Assets and Workers AI bindings.

On Android, the included deploy command uses Cloudflare's documented REST endpoints and the existing Wrangler login if available.

```sh
pnpm build
CLOUDFLARE_SUBDOMAIN=prahabrowser pnpm deploy
```

An explicit `CLOUDFLARE_API_TOKEN` overrides the Wrangler login. `CLOUDFLARE_ACCOUNT_ID` optionally limits account discovery. The deploy script checks the subdomain before uploading, and publishes only the `moksha-flocks` Worker. See [Cloudflare's Static Assets direct upload guide](https://developers.cloudflare.com/workers/static-assets/direct-upload/).

**Ask the Gita** uses the included classifier by default. To enable optional Workers AI inference, set the Worker variable `ENABLE_GITA_AI` to `true` on a Workers Free account. The REST deploy script verifies the account tier before enabling inference.
