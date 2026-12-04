# Comics Flocks

A standalone Cloudflare Worker with the Sanka catalogs and Comick sources used by Praha Stream. The Worker calls Sanka on the server and uses Praha Stream’s hosted relay for supported Comick chapter listings and reader HTML.

The English Pepper&Carrot edition uses Praha Stream’s index and images by David Revoy under CC BY 4.0.

GetComics listings and covers load through the Worker. BatCave uses its public catalog when available and displays a small set of known listings during upstream errors. These two sources link to their issue listings. Downloaded CBZ files can be read locally in the browser.

Readers can browse or search by source, save titles, sort chapters and resume reading on the same browser. Comics use the source’s available language. Chapter availability depends on each provider.

```sh
cd comics-flocks
npx wrangler dev
npx wrangler deploy
```
