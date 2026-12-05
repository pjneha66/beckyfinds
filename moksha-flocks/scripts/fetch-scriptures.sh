#!/bin/sh
set -eu

destination="${1:?Pass a destination directory}"
mkdir -p "$destination"
gita=https://raw.githubusercontent.com/ravisiyer/gita-data/710247be849cd03009e42a75b16d7cc7635a2bfb/data/v1
itihasa=https://raw.githubusercontent.com/rahular/itihasa/a9e3807cdd20d46a0757f6d94760b92eefd46464/res
curl -fsSL --retry 2 "$gita/verse.json" -o "$destination/gita-verses.json"
curl -fsSL --retry 2 "$gita/chapters.json" -o "$destination/gita-chapters.json"
curl -fsSL --retry 2 "$itihasa/ramayana.json" -o "$destination/ramayana.json"
curl -fsSL --retry 2 "$itihasa/mahabharata.json" -o "$destination/mahabharata.json"
