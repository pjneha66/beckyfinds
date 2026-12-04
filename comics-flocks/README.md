# Comics Flocks

A standalone Cloudflare Worker with the Sanka catalogs and Comick sources used by Praha Stream. The Worker calls Sanka on the server and uses Praha Stream’s hosted relay for supported Comick chapter listings and reader HTML.

The English Pepper&Carrot edition uses Praha Stream’s index and images by David Revoy under CC BY 4.0.

GetComics listings and covers load through the Worker. BatCave uses its public catalog when available and displays a small set of known listings during upstream errors. BatCave cards link to their issue listings. GetComics cards stay on Comics Flocks and support reading local CBZ files.

Golden Age Comics streams publicly available issue images from the Internet Archive’s Captain Marvel Adventures and Fawcett collections.

Read Comics Online uses the publisher’s public sitemap for title search and covers. A bundled index keeps browsing available when the sitemap request fails. Issue pages are unavailable when the source challenges the relay.

Readers can browse or search by source, save titles, sort chapters and resume reading on the same browser. Comics use the source’s available language. Chapter availability depends on each provider.

```sh
cd comics-flocks
npx wrangler dev
npx wrangler deploy
```
