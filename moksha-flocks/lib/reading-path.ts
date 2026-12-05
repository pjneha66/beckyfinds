export function readingPath(scripture: string, chapter: string | number, verse: string | number) {
  return `/read/${scripture}/?chapter=${encodeURIComponent(chapter)}&verse=${encodeURIComponent(verse)}`;
}

export function chapterPath(scripture: string, chapter: string | number) {
  return `/read/${scripture}/?chapter=${encodeURIComponent(chapter)}`;
}

export function bookPath(scripture: string) {
  return `/read/${scripture}/?mode=book`;
}
