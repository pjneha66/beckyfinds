import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const source = process.argv[2];
if (!source) throw new Error("Pass a directory containing the reviewed source JSON files.");
const read = async (name) => JSON.parse(await readFile(join(source, `${name}.json`), "utf8"));
const clean = (value) => {
  if (typeof value !== "string") throw new Error("Expected scripture text");
  return value.normalize("NFC").replace(/\r\n/g, "\n").trim();
};

const itihasa = "https://github.com/rahular/itihasa/tree/a9e3807cdd20d46a0757f6d94760b92eefd46464/res";
const gita = "https://github.com/ravisiyer/gita-data/tree/710247be849cd03009e42a75b16d7cc7635a2bfb/data/v1";
const books = {};
const gitaVerses = await read("gita-verses");
const gitaChapters = await read("gita-chapters");
if (gitaChapters.length !== 18 || gitaVerses.length !== 701) throw new Error("Unexpected Gita edition structure");
books["bhagavad-gita"] = gitaChapters.map((chapter) => ({
  id: String(chapter.chapter_number),
  name: clean(chapter.name_translation),
  group: "Bhagavad Gita",
  sourceUrl: gita,
  verses: gitaVerses.filter((verse) => verse.chapter_number === chapter.chapter_number).map((verse) => ({
    verseNumber: verse.verse_number,
    sanskrit: clean(verse.text),
  })),
}));

for (const id of ["ramayana", "mahabharata"]) {
  const volumes = Object.entries(await read(id));
  if (volumes.length !== (id === "ramayana" ? 4 : 9)) throw new Error(`Unexpected volume count: ${id}`);
  books[id] = volumes.flatMap(([volume, chapters], volumeIndex) => chapters.map((chapter, index) => {
    if (!Array.isArray(chapter.sn) || chapter.sn.length !== chapter.en?.length || !chapter.sn.length) {
      throw new Error(`Unaligned source arrays: ${id}/${volume}/${index + 1}`);
    }
    const designation = id === "ramayana" ? "Sarga" : "Chapter";
    const name = `${designation} ${chapter.chapter}${chapter.parva ? ` · ${clean(chapter.parva)}` : ""}`;
    return {
      id: `${volume}-${index + 1}`,
      name,
      group: `Volume ${volumeIndex + 1}`,
      sourceUrl: `${itihasa}/${id}.json`,
      verses: chapter.sn.map((text, position) => ({
        verseNumber: position + 1,
        sanskrit: clean(text),
        translation: { en: clean(chapter.en[position]) },
      })),
    };
  }));
}

const catalog = {};
const updates = [];
for (const [id, chapters] of Object.entries(books)) {
  const identifiers = new Set();
  catalog[id] = chapters.map(({ verses, ...chapter }) => {
    if (!/^[a-z0-9-]+$/.test(chapter.id) || identifiers.has(chapter.id)) throw new Error(`Duplicate or invalid chapter: ${id}/${chapter.id}`);
    identifiers.add(chapter.id);
    const numbers = new Set(verses.map((verse) => verse.verseNumber));
    if (!verses.length || !verses.every((verse) => verse.sanskrit || verse.translation?.en) || numbers.size !== verses.length) {
      throw new Error(`Invalid or duplicate passage: ${id}/${chapter.id}`);
    }
    updates.push([`public/content/${id}/${chapter.id}.json`, { ...chapter, verses }]);
    return { ...chapter, count: verses.length, first: verses[0].verseNumber };
  });
  console.log(`${id}: ${chapters.length} chapters, ${chapters.reduce((sum, chapter) => sum + chapter.verses.length, 0)} passages`);
  await mkdir(`public/content/${id}`, { recursive: true });
}
updates.push(["lib/data/catalog.json", catalog]);
for (const [path, value] of updates) {
  const next = JSON.stringify(value) + "\n";
  const existing = await readFile(path, "utf8").catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
  if (existing !== undefined && existing !== next) throw new Error(`Review differing content before replacing ${path}`);
}
for (const [path, value] of updates) await writeFile(path, JSON.stringify(value) + "\n");
