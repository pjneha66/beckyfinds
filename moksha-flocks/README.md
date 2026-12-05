# Moksha Flocks

Ancient Wisdom. Eternal Peace.

भक्ति से मोक्ष तक

A guest-first spiritual companion by Team Flocks. Read the Bhagavad Gita and the Itihāsa editions of the Ramayana and Mahabharata, keep a local Jaap practice, and listen to licensed devotional recordings or audio from your own device.

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open `/en/` on the local development server. In the library, select a chapter to read its complete text or **Read full book** to open the edition from the beginning and continue in order. Passage links open the individual reader. For service-worker and offline testing, run `pnpm build` and `pnpm preview`. Visit the production preview once online, open a chapter and select **Download chapter**. Jaap and local data storage work without an account.

```sh
pnpm lint
pnpm type-check
pnpm test
pnpm test:browser
```

Browser tests require Playwright Chromium on a supported host. See [deployment](DEPLOY.md), [content sources](DATA_SOURCES.md), and [current status](TASKS.md).

## Ask the Gita

Open **Ask the Gita** from Explore or the Gita library. An English question is matched against a small trained classifier. The Worker returns an original Sanskrit verse from the bundled edition, its reference and a reviewed English reflection. The optional Workers AI model can select from the same reviewed references. No user text is stored by the app.
