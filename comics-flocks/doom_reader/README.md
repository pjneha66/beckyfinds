# Comic Flock for Android

The Flutter app opens the hosted Comic Flock reader in Android WebView. It needs an internet connection. Native navigation lives in `lib/main.dart`. The reader theme, page controls and hold-to-zoom gesture live in `assets/edition.js`.

From this directory, with Flutter and the Android SDK installed, run the following commands.

```sh
flutter pub get
flutter analyze
flutter build apk --release
```

The APK is written to `build/app/outputs/flutter-apk/app-release.apk`. This build uses the local Android debug signing key. Updating an existing installation in place requires the same signing key.
