# Tasks

## Implemented

- Guest application shell, themes, scripture navigation and local activity dashboard.
- Full chapter and Single verse tabs, plus the zero-cost Ask the Gita verse classifier.
- 18 Gita chapters and the published Itihāsa corpus for both epics, with full-book and full-chapter reading.
- Local bookmarks, reading history, settings export and deletion.
- Jaap mala, session targets, tap counting and local session history.
- Devotional streaming with attributed recordings and a local audio player.
- Service worker and manifest, optional per-chapter offline downloads.
- Pinned sources and validation on repeatable imports.

## Remaining

- Review broader edition coverage and rights for matched Hindi and Marathi translations.
- Finish full interface localization and tune keyboard and screen-reader interactions.
- Expand full-text and transliteration search and prerender more chapter and verse pages.
- Expand chapter narration and Jaap options.
- Check installation on physical Android and iOS devices.
- Continue manual accessibility checks and periodic performance audits.
- Build Panchang and the rest of phases 2–4.

## Verified on Cloudflare Workers

- Playwright Chromium passed at 320, 375, 390, 430 and 768 CSS pixels for home and Jaap.
- A downloaded chapter, a bookmark and Jaap counts survived offline reload.
- Changing the interface locale kept the active scripture chapter and passage.
- All 124 precache asset URLs returned HTTP 200.
- The deployed Worker has the `ASSETS` and `AI` bindings. The guide remains a later feature.
- Home Lighthouse run on the deployed release scored 100/100 for performance and 100/100 for accessibility.
- Gita reader Lighthouse run on the deployed release scored 90/100 for performance and 100/100 for accessibility.
