# Comics Flocks

A standalone Cloudflare Worker with the Sanka catalogs and Comick sources used by Praha Stream. The Worker calls Sanka on the server and uses Praha Stream’s hosted relay for supported Comick chapter listings and reader HTML.

The English Pepper&Carrot edition uses Praha Stream’s index and images by David Revoy under CC BY 4.0.

GetComics listings and covers load through the Worker. The Worker uses its private reader relay for BatCave and Read Comics Online chapters and page images. If BatCave blocks its catalog, the app offers its direct search or home page for browser verification. GetComics is the default catalog. The reader opens direct CBZ and CBR issues from approved file hosts, plus local files from the shelf. CBZ pages load on demand. RAR5 CBRs with a complete Quick Open index and independent entries load individual pages. For older RAR4 and unindexed RAR5 issues, the reader follows block headers and loads independent pages in archive order. A + after the page count means more headers are being read. For solid and multivolume GetComics CBRs, the reader uses a dedicated UnRAR worker (node-unrar-js 2.0.2, licenses in public/unrar). It reads byte ranges through the requested page and keeps the decoder open. Seeking ahead through a solid group may require all preceding compressed data. Revisiting an uncached page can require replaying the group. Multipart issues need ordered or numbered direct links for each RAR volume on the listing and range support from the approved host. Both formats allow up to 5,000 pages of up to 32 MiB each. Encrypted issues, raw file splits and local multipart imports are unsupported.

The browser decoder in `public/libarchive/` contains the browser distribution of `libarchive.js@2.0.2` and its license. Keep the worker, module and WASM versions together and refresh the service worker cache when updating them.

Golden Age Comics streams publicly available issue images from the Internet Archive’s Captain Marvel Adventures and Fawcett collections.

Read Comics Online uses the publisher’s public sitemap for title search and covers. A bundled index keeps browsing available when the sitemap request fails. Read Comics Online’s chapter sitemaps supply direct issue links when its title page is unavailable. BatCave and Read Comics Online links use the current tab. Browser verification applies to the original site only. Use Back to return to Comics Flocks. Neither source switches to GetComics.

Readers can browse or search by source, save titles, sort chapters and resume reading on the same browser. Comics use the source’s available language. Chapter availability depends on each provider.

```sh
cd comics-flocks
npx wrangler dev -c wrangler.toml -c wrangler.relay.toml
npx wrangler deploy -c wrangler.relay.toml
npx wrangler deploy -c wrangler.toml
```

Select BatCave or Read Comics Online and paste a full issue URL into search to request that issue in the app without a catalog lookup. Supported paths are BatCave /reader/… and Read Comics Online /comic/series/issue. Read in app uses the selected source only. If the site denies the request, the reader accepts a local CBZ, CBR, or multiple JPEG, PNG, WebP or AVIF pages in numeric filename order. Local pages stay on the device.

## Android in-app reader

[Download Comic Flock 2.1.1 for Android](https://github.com/pjneha66/beckyfinds/releases/download/comics-flocks-v2.1.1/Comic-Flock-Doom-2.1.1.apk). Hold a comic page for 350 ms to zoom 2.5×, drag to follow a panel, and release to restore the page. See the [Flutter source and build instructions](doom_reader/README.md).

### Legacy Android app (1.0.0)

Download `ComicsFlocks.apk` from the `comics-flocks-v1.0.0` GitHub Release (or run `bash android/build.sh` with Android SDK platform 36, build tools 36.0.0, a JDK and your local Android debug keystore, then `adb install -r android/ComicsFlocks.apk` on Android 8 or later).

Choose Read Comics Online or BatCave and tap **Open Read Comics Online in app**, **Read in app**, or **Read BatCave in app** (direct BatCave `/reader/…` and Read Comics Online `/comic/…` links in search also open in app). The source handles verification and page navigation in a separate in-app WebView with third-party cookies and zoom enabled while keeping Comics Flocks open underneath. Tap **‹ Flocks** to return to the shelf and all other sources. Page progress from these views stays outside the Comics Flocks progress tracker. The normal website retains its web reader and on-device fallback links for both sources on `/live`.

When the Worker gets a 403 for a BatCave catalog, Comics Flocks also tries a direct browser request. The website tries the same approach for denied or unreachable issues from BatCave and Read Comics Online. This works only when the source permits cross-origin reads. No source login cookies are sent. Retry issue repeats the request in the same reader. Android uses this flow for BatCave issues and retains its own source view for verification and Read Comics Online.

## Private reader relay

The website calls `comics-flocks-reader-relay` through the `READER_RELAY` service binding. Deploy the relay first. Its public address and preview URLs are disabled. It accepts only GET requests for approved source pages and images, omits cookies, refuses redirects and preserves source denials. A 403 means the provider still needs to allow access.

## Optional external relay override

Set the Comics Flocks Worker secret `RELAY_URL` to a trusted HTTPS endpoint authorized to serve both sources. Use `npx wrangler secret put RELAY_URL` from this directory and supply the URL at the prompt. This secret takes precedence over the private binding. Never put a secret in client code or the browser address bar.

The Worker sends a GET request with the original address in the `url` query parameter. The endpoint must return the original HTML as text/html or the requested image with its actual image content type, preserve denial status codes and restrict its own upstream destinations. Redirects are not followed. Only BatCave catalog, title and issue HTML, Read Comics Online title and issue HTML, and their allowed page image paths use this endpoint. Read Comics Online keeps its public sitemap index. Challenge pages do not supply issues. There is no GetComics or Internet Archive substitution.

### Private Live View test

Double-click `Live View.command` on the signed-in Mac (Node, cached Wrangler 4 and browser write access required). The launcher starts a Cloudflare Browser Run session with Read Comics Online and BatCave in separate remote tabs inside Comics Flocks. Use the remote address bar for a specific issue. Verification and reading stay in that remote browser. The reader API receives no cookies or session data.

The signed link grants control. Keep it private. The connection must start within two minutes. Disconnect closes the viewer and the browser expires after 60 seconds of inactivity. Browser time counts against the Cloudflare account. A source may still deny access.

### Mobile Live View

Select Read Comics Online or BatCave and tap Launch Live View. The issue list also opens the selected issue directly in Live View. The Worker uses its Browser Run binding. The public launcher requires no access code. Set LIVE_SIGNING_KEY via Wrangler secrets to sign disconnect tokens. Starts are limited to two per minute per IP at each Cloudflare location. Sessions share the account browser quota and restrict HTTP destinations to the chosen source, its subdomains and Cloudflare verification. Device VPN connections apply only to direct device links. The optional Mac launcher remains separate.
