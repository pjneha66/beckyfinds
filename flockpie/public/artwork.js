export function artworkPath(item, kind) {
  return './api/art?' + new URLSearchParams({
    id: item.id, type: item.type, kind, title: item.title, year: item.year.slice(0, 4),
    url: item[kind] || '',
  });
}

export function loadArtwork(image, item, kind, onMissing) {
  const original = item[kind];
  const backup = artworkPath(item, kind);
  image.addEventListener('error', () => {
    if (image.getAttribute('src') === backup) onMissing();
    else image.src = backup;
  });
  image.src = original && !original.startsWith('https://media.moctale.in/') ? original : backup;
}
