# Book Flock

Book Flock searches Open Library, Project Gutenberg, and Internet Archive metadata from one site. Public-domain Gutenberg books and recent Standard Ebooks editions open in the built-in reader, which remembers reading progress on the device. Borrowable records display their catalog information on-site. The source directory is informational. Anna’s Archive presents an automated browser challenge to Book Flock’s server and is unavailable as a search backend.

The Worker uses the Internet Archive Advanced Search API for catalog records, Open Library’s search API, Gutendex public-domain metadata, the University of Kent Gutenberg mirror, and Standard Ebooks’ public Atom feed. A snapshot of new Standard Ebooks editions and their text is included for when the live feed is inaccessible. The eight starter classics ship with full Gutenberg text files and their license notices so they open even when remote catalogs are down. Public-domain status can differ by country.

```sh
cd book-flock
npx wrangler dev
npx wrangler deploy
```

The reader has full-screen text, chapter and volume selectors where available, adjustable text size, day and night modes, and a local Continue Reading shelf. The complete Sherlock Holmes collection links to the nine bundled Gutenberg volumes. Search results can be filtered by source; public-domain or openly licensed Internet Archive records can open a scan in the reader.
