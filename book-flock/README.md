# Book Flock

Book Flock searches Open Library and Project Gutenberg from one site. Public-domain Gutenberg books and recent Standard Ebooks editions open in the built-in reader, which remembers reading progress on the device. Borrowable records open the source library. The source directory includes the user-supplied ebook sites, and the Anna’s Archive shortcut passes the current search to its own site.

The Worker uses Open Library’s search API, Gutendex public-domain metadata, the University of Kent Gutenberg mirror, and Standard Ebooks’ public Atom feed. A snapshot of new Standard Ebooks editions and their text is included for when the live feed is inaccessible. The eight starter classics ship with full Gutenberg text files and their license notices so they open even when remote catalogs are down. Public-domain status can differ by country.

```sh
cd book-flock
npx wrangler dev
npx wrangler deploy
```
