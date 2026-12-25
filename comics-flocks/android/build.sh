#!/bin/bash
set -eu
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
bin="$sdk/build-tools/36.0.0"
platform="$sdk/platforms/android-36/android.jar"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{res/drawable,classes}
cp ../public/icon-192.png "$tmp/res/drawable/icon.png"
"$bin/aapt2" compile --dir "$tmp/res" -o "$tmp/res.zip"
"$bin/aapt2" link -I "$platform" --manifest AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 35 --version-code 2 --version-name 1.1 -o "$tmp/base.apk" "$tmp/res.zip"
javac --release 11 -classpath "$platform" -d "$tmp/classes" MainActivity.java
"$bin/d8" --min-api 26 --lib "$platform" --output "$tmp" "$tmp"/classes/dev/prahabrowser/comicsflocks/*.class
(cd "$tmp" && zip -q base.apk classes.dex)
"$bin/zipalign" -f 4 "$tmp/base.apk" "$tmp/aligned.apk"
"$bin/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-key-alias androiddebugkey --ks-pass pass:android --out ComicsFlocks.apk "$tmp/aligned.apk"
"$bin/apksigner" verify --verbose ComicsFlocks.apk
