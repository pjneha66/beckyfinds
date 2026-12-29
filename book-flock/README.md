# Book Flock

Book Flock searches Open Library, Project Gutenberg, and Internet Archive metadata from one site. Public-domain Gutenberg books and recent Standard Ebooks editions open in the built-in reader, which remembers reading progress on the device. Borrowable records display their catalog information on-site. The source directory is informational. Anna’s Archive presents an automated browser challenge to Book Flock’s server and is unavailable as a search backend.

The Worker uses the Internet Archive Advanced Search API for catalog records, Open Library’s search API, Gutendex public-domain metadata, the University of Kent Gutenberg mirror, and Standard Ebooks’ public Atom feed. A snapshot of new Standard Ebooks editions and their text is included for when the live feed is inaccessible. The eight starter classics ship with full Gutenberg text files and their license notices so they open even when remote catalogs are down. Public-domain status can differ by country.

```sh
cd book-flock
npx wrangler dev
npx wrangler deploy
```

The reader has full-screen text, chapter and volume selectors where available, adjustable text size, day and night modes, and a local Continue Reading shelf. The complete Sherlock Holmes collection links to the nine bundled Gutenberg volumes. Search results can be filtered by source; public-domain or openly licensed Internet Archive records can open a scan in the reader.

## Book Flock for Android

Build from `comics-flocks/doom_reader` with `flutter build apk --release --dart-define=BOOKS=true --build-name=1.1.0 --build-number=2`. The APK uses `dev.prahabrowser.bookflock` and the shared project's local debug signing key. Keep the same key and increase the build number for updates.

The Android edition loads the Book Flock Worker and applies the Sherlock Holmes theme from `assets/books.js`. Discover defaults to Book Flock's search and reader. Use Source to switch catalogs without losing the title, then press Search. OceanofPDF may require browser verification. The open-in-browser button keeps the current URL. Sources sends the search term only to the chosen catalog when you open it. Seven sites accept a query and four are browse-only. Third-party sites use a separate in-app browser and their own reading controls. Library shows recent reads, classics and new editions. Internet access is required.
