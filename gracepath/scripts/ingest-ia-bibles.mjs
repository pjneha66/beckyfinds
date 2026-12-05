import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const tmpDir = process.env.TMPDIR || "/data/user/0/ai.antigem/files/usr/tmp";

const BOOKS_66 = [
  { num: 1, id: "genesis", name: "Genesis", testament: "Old Testament", category: "Pentateuch" },
  { num: 2, id: "exodus", name: "Exodus", testament: "Old Testament", category: "Pentateuch" },
  { num: 3, id: "leviticus", name: "Leviticus", testament: "Old Testament", category: "Pentateuch" },
  { num: 4, id: "numbers", name: "Numbers", testament: "Old Testament", category: "Pentateuch" },
  { num: 5, id: "deuteronomy", name: "Deuteronomy", testament: "Old Testament", category: "Pentateuch" },
  { num: 6, id: "joshua", name: "Joshua", testament: "Old Testament", category: "History" },
  { num: 7, id: "judges", name: "Judges", testament: "Old Testament", category: "History" },
  { num: 8, id: "ruth", name: "Ruth", testament: "Old Testament", category: "History" },
  { num: 9, id: "1samuel", name: "1 Samuel", testament: "Old Testament", category: "History" },
  { num: 10, id: "2samuel", name: "2 Samuel", testament: "Old Testament", category: "History" },
  { num: 11, id: "1kings", name: "1 Kings", testament: "Old Testament", category: "History" },
  { num: 12, id: "2kings", name: "2 Kings", testament: "Old Testament", category: "History" },
  { num: 13, id: "1chronicles", name: "1 Chronicles", testament: "Old Testament", category: "History" },
  { num: 14, id: "2chronicles", name: "2 Chronicles", testament: "Old Testament", category: "History" },
  { num: 15, id: "ezra", name: "Ezra", testament: "Old Testament", category: "History" },
  { num: 16, id: "nehemiah", name: "Nehemiah", testament: "Old Testament", category: "History" },
  { num: 17, id: "esther", name: "Esther", testament: "Old Testament", category: "History" },
  { num: 18, id: "job", name: "Job", testament: "Old Testament", category: "Wisdom" },
  { num: 19, id: "psalms", name: "Psalms", testament: "Old Testament", category: "Wisdom" },
  { num: 20, id: "proverbs", name: "Proverbs", testament: "Old Testament", category: "Wisdom" },
  { num: 21, id: "ecclesiastes", name: "Ecclesiastes", testament: "Old Testament", category: "Wisdom" },
  { num: 22, id: "songofsolomon", name: "Song of Solomon", testament: "Old Testament", category: "Wisdom" },
  { num: 23, id: "isaiah", name: "Isaiah", testament: "Old Testament", category: "Prophets" },
  { num: 24, id: "jeremiah", name: "Jeremiah", testament: "Old Testament", category: "Prophets" },
  { num: 25, id: "lamentations", name: "Lamentations", testament: "Old Testament", category: "Prophets" },
  { num: 26, id: "ezekiel", name: "Ezekiel", testament: "Old Testament", category: "Prophets" },
  { num: 27, id: "daniel", name: "Daniel", testament: "Old Testament", category: "Prophets" },
  { num: 28, id: "hosea", name: "Hosea", testament: "Old Testament", category: "Prophets" },
  { num: 29, id: "joel", name: "Joel", testament: "Old Testament", category: "Prophets" },
  { num: 30, id: "amos", name: "Amos", testament: "Old Testament", category: "Prophets" },
  { num: 31, id: "obadiah", name: "Obadiah", testament: "Old Testament", category: "Prophets" },
  { num: 32, id: "jonah", name: "Jonah", testament: "Old Testament", category: "Prophets" },
  { num: 33, id: "micah", name: "Micah", testament: "Old Testament", category: "Prophets" },
  { num: 34, id: "nahum", name: "Nahum", testament: "Old Testament", category: "Prophets" },
  { num: 35, id: "habakkuk", name: "Habakkuk", testament: "Old Testament", category: "Prophets" },
  { num: 36, id: "zephaniah", name: "Zephaniah", testament: "Old Testament", category: "Prophets" },
  { num: 37, id: "haggai", name: "Haggai", testament: "Old Testament", category: "Prophets" },
  { num: 38, id: "zechariah", name: "Zechariah", testament: "Old Testament", category: "Prophets" },
  { num: 39, id: "malachi", name: "Malachi", testament: "Old Testament", category: "Prophets" },
  { num: 40, id: "matthew", name: "Matthew", testament: "New Testament", category: "Gospels" },
  { num: 41, id: "mark", name: "Mark", testament: "New Testament", category: "Gospels" },
  { num: 42, id: "luke", name: "Luke", testament: "New Testament", category: "Gospels" },
  { num: 43, id: "john", name: "John", testament: "New Testament", category: "Gospels" },
  { num: 44, id: "acts", name: "Acts", testament: "New Testament", category: "History" },
  { num: 45, id: "romans", name: "Romans", testament: "New Testament", category: "Pauline Epistles" },
  { num: 46, id: "1corinthians", name: "1 Corinthians", testament: "New Testament", category: "Pauline Epistles" },
  { num: 47, id: "2corinthians", name: "2 Corinthians", testament: "New Testament", category: "Pauline Epistles" },
  { num: 48, id: "galatians", name: "Galatians", testament: "New Testament", category: "Pauline Epistles" },
  { num: 49, id: "ephesians", name: "Ephesians", testament: "New Testament", category: "Pauline Epistles" },
  { num: 50, id: "philippians", name: "Philippians", testament: "New Testament", category: "Pauline Epistles" },
  { num: 51, id: "colossians", name: "Colossians", testament: "New Testament", category: "Pauline Epistles" },
  { num: 52, id: "1thessalonians", name: "1 Thessalonians", testament: "New Testament", category: "Pauline Epistles" },
  { num: 53, id: "2thessalonians", name: "2 Thessalonians", testament: "New Testament", category: "Pauline Epistles" },
  { num: 54, id: "1timothy", name: "1 Timothy", testament: "New Testament", category: "Pauline Epistles" },
  { num: 55, id: "2timothy", name: "2 Timothy", testament: "New Testament", category: "Pauline Epistles" },
  { num: 56, id: "titus", name: "Titus", testament: "New Testament", category: "Pauline Epistles" },
  { num: 57, id: "philemon", name: "Philemon", testament: "New Testament", category: "Pauline Epistles" },
  { num: 58, id: "hebrews", name: "Hebrews", testament: "New Testament", category: "General Epistles" },
  { num: 59, id: "james", name: "James", testament: "New Testament", category: "General Epistles" },
  { num: 60, id: "1peter", name: "1 Peter", testament: "New Testament", category: "General Epistles" },
  { num: 61, id: "2peter", name: "2 Peter", testament: "New Testament", category: "General Epistles" },
  { num: 62, id: "1john", name: "1 John", testament: "New Testament", category: "General Epistles" },
  { num: 63, id: "2john", name: "2 John", testament: "New Testament", category: "General Epistles" },
  { num: 64, id: "3john", name: "3 John", testament: "New Testament", category: "General Epistles" },
  { num: 65, id: "jude", name: "Jude", testament: "New Testament", category: "General Epistles" },
  { num: 66, id: "revelation", name: "Revelation", testament: "New Testament", category: "Prophecy" },
];

function parseKjv(raw) {
  const lines = raw.split(/\r?\n/);
  const books = new Map();
  let curBook = 0;
  let curChap = 0;
  let curVerse = 0;
  let curText = [];

  const flush = () => {
    if (!curBook || !curChap || !curVerse) return;
    if (!books.has(curBook)) books.set(curBook, new Map());
    const chapMap = books.get(curBook);
    if (!chapMap.has(curChap)) chapMap.set(curChap, []);
    chapMap.get(curChap).push({ verse: curVerse, text: curText.join(" ").replace(/\s+/g, " ").trim() });
  };

  for (const line of lines) {
    const m = line.match(/^(\d{2}):(\d{3}):(\d{3})\s+(.*)$/);
    if (m) {
      flush();
      curBook = Number(m[1]);
      curChap = Number(m[2]);
      curVerse = Number(m[3]);
      curText = [m[4].trim()];
    } else if (curBook && line.trim() && !line.startsWith("Book ")) {
      if (line.startsWith("           ")) {
        curText.push(line.trim());
      } else if (!line.includes("End of Project Gutenberg") && !line.includes("*** END")) {
        // ignore colophon/book headers
      }
    }
  }
  flush();
  return books;
}

function parseWeb(raw) {
  const lines = raw.split(/\r?\n/);
  const books = new Map();
  const nameToNum = new Map(BOOKS_66.map((b) => [b.name.toLowerCase(), b.num]));
  const aliases = {
    "the first book of samuel": 9,
    "the second book of samuel": 10,
    "the first book of kings": 11,
    "the second book of kings": 12,
    "the first book of chronicles": 13,
    "the second book of chronicles": 14,
    "the psalms": 19,
    "the good news according to matthew": 40,
    "the good news according to mark": 41,
    "the good news according to luke": 42,
    "the good news according to john": 43,
    "the acts of the apostles": 44,
    "paul's letter to the romans": 45,
    "paul's first letter to the corinthians": 46,
    "paul's second letter to the corinthians": 47,
    "paul's letter to the galatians": 48,
    "paul's letter to the ephesians": 49,
    "paul's letter to the philippians": 50,
    "paul's letter to the colossians": 51,
    "paul's first letter to the thessalonians": 52,
    "paul's second letter to the thessalonians": 53,
    "paul's first letter to timothy": 54,
    "paul's second letter to timothy": 55,
    "paul's letter to titus": 56,
    "paul's letter to philemon": 57,
    "the letter to the hebrews": 58,
    "the letter from james": 59,
    "peter's first letter": 60,
    "peter's second letter": 61,
    "john's first letter": 62,
    "john's second letter": 63,
    "john's third letter": 64,
    "the letter from jude": 65,
    "the revelation to john": 66,
  };
  for (const [k, v] of Object.entries(aliases)) nameToNum.set(k, v);

  let started = false;
  let curBook = 0;
  let bodyLines = [];

  const flushBook = () => {
    if (!curBook || bodyLines.length === 0) return;
    const text = bodyLines.join(" ").replace(/\s+/g, " ").trim();
    const regex = /(?:^|\s)(\d+):(\d+)\s+/g;
    const matches = [...text.matchAll(regex)];
    const chapMap = new Map();
    for (let i = 0; i < matches.length; i++) {
      const chap = Number(matches[i][1]);
      const verse = Number(matches[i][2]);
      const start = matches[i].index + matches[i][0].length;
      const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
      const vText = text.slice(start, end).trim();
      if (!chapMap.has(chap)) chapMap.set(chap, []);
      chapMap.get(chap).push({ verse, text: vText });
    }
    if (chapMap.size > 0) {
      books.set(curBook, chapMap);
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "*** START OF THIS PROJECT GUTENBERG EBOOK THE WORLD ENGLISH BIBLE ***") {
      started = true;
      continue;
    }
    if (!started) continue;
    if (
      trimmed.startsWith("End of the Project Gutenberg") ||
      trimmed.startsWith("*** END OF THIS PROJECT") ||
      (curBook === 66 && trimmed === "The Glossary")
    ) {
      break;
    }
    // Skip TOC lines until first Genesis heading
    if (!curBook && trimmed !== "Genesis") continue;

    const lower = trimmed.toLowerCase();
    if (nameToNum.has(lower)) {
      const candidateNum = nameToNum.get(lower);
      // Only treat as book header if moving forward (or Genesis at start)
      if (candidateNum > curBook) {
        flushBook();
        curBook = candidateNum;
        bodyLines = [];
        continue;
      }
    }
    if (curBook && trimmed) {
      if (/^\[\d+\]\s+back to/i.test(trimmed) || trimmed === "Footnotes") continue;
      bodyLines.push(trimmed);
    }
  }
  flushBook();
  return books;
}

function writeEdition(editionId, booksMap) {
  const outBase = resolve(rootDir, "public/bibles", editionId.toLowerCase());
  mkdirSync(outBase, { recursive: true });
  let totalChapters = 0;
  let totalVerses = 0;
  const bookSummaries = [];

  for (const meta of BOOKS_66) {
    const chapMap = booksMap.get(meta.num) || new Map();
    const chapters = {};
    const chapNums = [...chapMap.keys()].sort((a, b) => a - b);
    for (const c of chapNums) {
      const verses = chapMap.get(c);
      chapters[c] = verses;
      totalChapters++;
      totalVerses += verses.length;
    }
    writeFileSync(
      resolve(outBase, `${meta.id}.json`),
      JSON.stringify({
        bookId: meta.id,
        bookName: meta.name,
        testament: meta.testament,
        edition: editionId,
        chapters,
      })
    );
    bookSummaries.push({
      id: meta.id,
      name: meta.name,
      testament: meta.testament,
      category: meta.category,
      totalChapters: chapNums.length,
    });
  }

  return { totalBooks: bookSummaries.length, totalChapters, totalVerses, bookSummaries };
}

const kjvRaw = readFileSync(resolve(tmpDir, "kjv_ia.txt"), "latin1");
const webRaw = readFileSync(resolve(tmpDir, "web_ia.txt"), "latin1");

const kjvReport = writeEdition("KJV", parseKjv(kjvRaw));
const webReport = writeEdition("WEB", parseWeb(webRaw));

writeFileSync(
  resolve(rootDir, "public/bibles/books.json"),
  JSON.stringify(
    {
      sources: {
        KJV: "Internet Archive (newetextofbible00030gut / bible13.txt)",
        WEB: "Internet Archive (the-world-english-bible-web / The World English Bible (WEB).txt)",
      },
      books: webReport.bookSummaries,
    },
    null,
    2
  )
);

console.log("KJV:", kjvReport.totalBooks, "books,", kjvReport.totalChapters, "chapters,", kjvReport.totalVerses, "verses");
console.log("WEB:", webReport.totalBooks, "books,", webReport.totalChapters, "chapters,", webReport.totalVerses, "verses");
