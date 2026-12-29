# Manga Flocks

Manga Flocks is a standalone Cloudflare Workers site based on the Books and Manga reader patterns used in Praha Stream.

- Browse MangaDex by popularity, recent updates, search and chapter language.
- Find more titles through WeebCentral catalog search and official WEBTOON listings from Praha Stream’s ComicK source service.
- Read chapters from MangaDex and WeebCentral in page or vertical-scroll mode, with page jump and original or data-saver quality.
- Browse Comix’s public latest and popular shelves. Comix chapter pages are currently unavailable.
- My Shelf and Continue Reading are stored in the current browser.

MangaDex and its scanlation groups are credited in the chapter picker and reader. MangaDex chapter images load from MangaDex’s delivery network. The Worker relays WeebCentral chapter lists and images from the source when requested. Public WEBTOON episodes open in the reader, with a link to the publisher’s listing. The site has no ads or paid reader tier.

Scanlation group leaders can contact the BeckyFinds repository maintainer to request removal. Set the Worker’s `MANGADEX_BLOCKED_GROUPS` variable to comma-separated MangaDex group IDs to remove their chapters from both listing and playback.

```sh
cd manga-flocks
npx wrangler dev
npx wrangler deploy
```

## Android

Manga Flocks shares the Flutter reader in `comics-flocks/doom_reader`. From that directory run:

```sh
flutter pub get
flutter build apk --release --dart-define=MANGA=true --build-name=1.0.0 --build-number=1
```

The APK is at `build/app/outputs/flutter-apk/app-release.apk`. The Manga build uses `dev.prahabrowser.mangaflocks`, separate storage, and the Manga Flocks website. Without the define, the project builds Comic Flock. The current release configuration uses the local Android debug key. Preserve the signing key for updates and increment the build number.
