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

Build from `comics-flocks/doom_reader` with `flutter build apk --release --dart-define=BOOKS=true --build-name=1.2.2 --build-number=5`. The APK uses `dev.prahabrowser.bookflock` and the shared project's local debug signing key. Keep the same key and increase the build number for updates.

The Android edition loads the Book Flock Worker and applies the Sherlock Holmes theme from `assets/books.js`. Discover defaults to Book Flock's search and reader. Use Source to switch catalogs without losing the title, then press Search. Seven catalogs accept a query and four offer browsing under Sources. Android uses a separate temporary WebView for catalog extraction. A site such as OceanofPDF may show an access check. Supported text and EPUB editions use the paginated reader. Direct PDFs use a native page viewer with saved progress. File downloads are limited to 256 MiB and extracted text to four million characters. The Open Library and Internet Archive source searches use public scans with OCR text. Open Library editions retain their linked scan identifiers. OCR can contain transcription errors. Selected catalogs do not substitute another provider if the edition cannot be read. Multi-part works open an edition or chapter list inside Book Flock. Blocked, loan-only, encrypted and unsupported files may remain unavailable. Internet access is required.
