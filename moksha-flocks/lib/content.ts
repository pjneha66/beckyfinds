export const LANGUAGES = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "hi", name: "हिन्दी", nameNative: "हिन्दी", dir: "ltr" },
  { code: "sa", name: "संस्कृतम्", nameNative: "संस्कृतम्", dir: "ltr" },
  { code: "mr", name: "मराठी", nameNative: "मराठी", dir: "ltr" },
] as const;

export type AppLanguage = (typeof LANGUAGES)[number]["code"];

export const DEFAULT_LOCALE: AppLanguage = "en";
export const LOCALES: AppLanguage[] = ["en", "hi", "sa", "mr"];

export const NAMESPACE = "common";

export interface ScriptureMeta {
  id: string;
  name: string;
  nameNative?: string;
  shortName: string;
  kind?: "scripture" | "ebook";
  description?: string;
  attribution?: string; // traditional author / compiler
  edition?: string;
  language?: string;
  coverImage?: string;
  coverCredit?: string;
  sourceUrl?: string;
  archiveUrl?: string;
  license?: string;
  licenseName?: string;
  translationType?: "human" | "machine" | "mixed";
  structure: "book-kanda-chapter-verse" | "chapter-verse" | "sarga-verse" | "custom";
  sections: string[]; // book/kanda names
}

export interface ScriptureRegistry {
  [scriptureId: string]: ScriptureMeta;
}

export const SCRIPTURES: ScriptureRegistry = {
  "bhagavad-gita": {
    id: "bhagavad-gita",
    name: "Shrimad Bhagavad Gita",
    nameNative: "श्रीमद्भगवद्गीता",
    shortName: "Gita",
    description: "The Song of the Divine — a 700-verse Sanskrit scripture that is part of the Mahabharata.",
    attribution: "Traditionally attributed to Ved Vyasa; spoken by Shri Krishna to Arjuna",
    edition: "Gita Data Sanskrit edition",
    language: "Sanskrit",
    coverImage: "/images/covers/bhagavad-gita.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://sa.wikisource.org/wiki/भगवद्गीता_(आनिबेसेण्ट्,_भगवान्दासश्च)",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "chapter-verse",
    sections: ["Chapter 1", "Chapter 2", "Chapter 3", "Chapter 4", "Chapter 5", "Chapter 6", "Chapter 7", "Chapter 8", "Chapter 9", "Chapter 10", "Chapter 11", "Chapter 12", "Chapter 13", "Chapter 14", "Chapter 15", "Chapter 16", "Chapter 17", "Chapter 18"],
  },
  "ramayana": {
    id: "ramayana",
    name: "Valmiki Ramayana",
    nameNative: "वाल्मीकीय रामायणम्",
    shortName: "Ramayana",
    description: "The ancient epic of Shri Ram composed by Sage Valmiki.",
    attribution: "Valmiki",
    edition: "Manmatha Nath Dutt edition · Itihāsa",
    language: "Sanskrit",
    coverImage: "/images/covers/ramayana-english.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://sa.wikisource.org/wiki/रामायणम्",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "book-kanda-chapter-verse",
    sections: ["Bal Kanda", "Ayodhya Kanda", "Aranya Kanda", "Kishkindha Kanda", "Sundar Kanda", "Lanka Kanda", "Uttar Kanda"],
  },
  "mahabharata": {
    id: "mahabharata",
    name: "Mahabharata",
    nameNative: "महाभारतम्",
    shortName: "Mahabharata",
    description: "The great epic of the Bharata dynasty, containing the Bhagavad Gita.",
    attribution: "Ved Vyasa",
    edition: "Manmatha Nath Dutt edition · Itihāsa",
    language: "Sanskrit",
    coverImage: "/images/covers/mahabharata-english.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://sa.wikisource.org/wiki/महाभारतम्/आदिपर्व/००१",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "book-kanda-chapter-verse",
    sections: ["Adi Parva", "Sabha Parva", "Vana Parva", "Virata Parva", "Udyoga Parva", "Bhishma Parva", "Drona Parva", "Karna Parva", "Shalya Parva", "Sauptika Parva", "Stri Parva", "Shanti Parva", "Anushasana Parva", "Ashvamedhika Parva", "Ashramavasika Parva", "Mausala Parva", "Mahaprasthanika Parva", "Swargarohana Parva"],
  },
  "song-celestial": {
    id: "song-celestial",
    name: "The Song Celestial (Bhagavad-Gita)",
    nameNative: "श्रीमद्भगवद्गीता (अंग्रेज़ी पद्य)",
    shortName: "Song Celestial",
    kind: "ebook",
    description: "Sir Edwin Arnold's classic 1885 poetic English translation of all 18 chapters of the Bhagavad-Gita.",
    attribution: "Translated by Sir Edwin Arnold (1885)",
    edition: "Public Domain Ebook · 18 Full Chapters",
    language: "English",
    coverImage: "/images/covers/song-celestial.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://www.gutenberg.org/ebooks/2388",
    archiveUrl: "https://archive.org/details/cu31924075056071",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "chapter-verse",
    sections: ["The Song Celestial"],
  },
  "dhammapada": {
    id: "dhammapada",
    name: "The Dhammapada",
    nameNative: "धम्मपद",
    shortName: "Dhammapada",
    kind: "ebook",
    description: "A foundational collection of 423 verses of Buddhist wisdom in 26 complete chapters, translated from Pali.",
    attribution: "Translated by F. Max Müller (Sacred Books of the East, Vol. X)",
    edition: "Public Domain Ebook · 26 Chapters (423 Verses)",
    language: "English",
    coverImage: "/images/covers/dhammapada.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://www.gutenberg.org/ebooks/2017",
    archiveUrl: "https://archive.org/details/wg910",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "chapter-verse",
    sections: ["The Dhammapada"],
  },
  "yoga-sutras": {
    id: "yoga-sutras",
    name: "The Yoga Sutras of Patanjali",
    nameNative: "योगसूत्रम्",
    shortName: "Yoga Sutras",
    kind: "ebook",
    description: "The Book of the Spiritual Man — all four Padas (195 sutras) with Charles Johnston's complete commentary.",
    attribution: "Patanjali · Interpreted by Charles Johnston (1912)",
    edition: "Public Domain Ebook · 4 Books (Sutras & Commentary)",
    language: "English",
    coverImage: "/images/covers/yoga-sutras.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://www.gutenberg.org/ebooks/2526",
    archiveUrl: "https://archive.org/details/yogasutrasofpata00pata",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "chapter-verse",
    sections: ["Yoga Sutras"],
  },
  "upanishads": {
    id: "upanishads",
    name: "Three Upanishads (Isa, Katha, Kena)",
    nameNative: "ईश-कठ-केन उपनिषदः",
    shortName: "Three Upanishads",
    kind: "ebook",
    description: "Complete English translation and commentary on the Isa, Katha, and Kena Upanishads.",
    attribution: "Translated by Swami Paramananda (1919)",
    edition: "Public Domain Ebook · 3 Complete Upanishads",
    language: "English",
    coverImage: "/images/covers/upanishads.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://www.gutenberg.org/ebooks/3283",
    archiveUrl: "https://archive.org/details/upanishads00paragoog",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "chapter-verse",
    sections: ["Principal Upanishads"],
  },
  "ramayana-english": {
    id: "ramayana-english",
    name: "The Ramayana of Valmiki (English Verse)",
    nameNative: "वाल्मीकीय रामायणम्",
    shortName: "Ramayana (EN)",
    kind: "ebook",
    description: "Ralph T. H. Griffith's complete English metrical translation of Valmiki's Ramayana across 6 Books and 493 Cantos.",
    attribution: "Translated by Ralph T. H. Griffith (1870)",
    edition: "Public Domain Ebook · 6 Books · 493 Cantos",
    language: "English",
    coverImage: "/images/covers/ramayana-english.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://www.gutenberg.org/ebooks/24869",
    archiveUrl: "https://archive.org/details/in.ernet.dli.2015.59401",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "book-kanda-chapter-verse",
    sections: ["Book I", "Book II", "Book III", "Book IV", "Book V", "Book VI"],
  },
  "mahabharata-english": {
    id: "mahabharata-english",
    name: "The Maha-Bharata (English Verse)",
    nameNative: "महाभारतम्",
    shortName: "Mahabharata (EN)",
    kind: "ebook",
    description: "Romesh Chunder Dutt's classic English verse rendering of the Mahabharata across 12 complete Books.",
    attribution: "Condensed into English Verse by Romesh C. Dutt (1899)",
    edition: "Public Domain Ebook · 12 Full Books",
    language: "English",
    coverImage: "/images/covers/mahabharata-english.webp",
    coverCredit: "Original AI-generated artwork (Team Flocks)",
    sourceUrl: "https://www.gutenberg.org/ebooks/19630",
    archiveUrl: "https://archive.org/details/mahabharata00duttuoft",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "chapter-verse",
    sections: ["Maha-Bharata (Dutt)"],
  },
} as const;

export function getScripture(scriptureId: string): ScriptureMeta | undefined {
  return SCRIPTURES[scriptureId];
}

export function listScriptures(): ScriptureMeta[] {
  return Object.values(SCRIPTURES);
}

export function listSacredScriptures(): ScriptureMeta[] {
  return Object.values(SCRIPTURES).filter((item) => item.kind !== "ebook");
}

export function listEbooks(): ScriptureMeta[] {
  return Object.values(SCRIPTURES).filter((item) => item.kind === "ebook");
}

export interface Verse {
  verseNumber: string | number;
  sanskrit: string;
  transliteration?: string;
  translation?: Partial<Record<AppLanguage, string>>;
  wordByWord?: string;
  commentary?: string;
  isIntro?: boolean;
  audioUrl?: string;
}

export interface Chapter {
  chapterNumber: string | number;
  name: string;
  nameNative?: string;
  summary?: string;
  sourceUrl?: string;
  verses: Verse[];
}

export interface ScriptureData {
  scriptureId: string;
  chapters: Chapter[];
}
