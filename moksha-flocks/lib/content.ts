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
  description?: string;
  attribution?: string; // traditional author / compiler
  edition?: string;
  language?: string;
  sourceUrl?: string;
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
    sourceUrl: "https://sa.wikisource.org/wiki/महाभारतम्/आदिपर्व/००१",
    license: "Public domain",
    licenseName: "Public domain",
    structure: "book-kanda-chapter-verse",
    sections: ["Adi Parva", "Sabha Parva", "Vana Parva", "Virata Parva", "Udyoga Parva", "Bhishma Parva", "Drona Parva", "Karna Parva", "Shalya Parva", "Sauptika Parva", "Stri Parva", "Shanti Parva", "Anushasana Parva", "Ashvamedhika Parva", "Ashramavasika Parva", "Mausala Parva", "Mahaprasthanika Parva", "Swargarohana Parva"],
  },
} as const;

export function getScripture(scriptureId: string): ScriptureMeta | undefined {
  return SCRIPTURES[scriptureId];
}

export function listScriptures(): ScriptureMeta[] {
  return Object.values(SCRIPTURES);
}

export interface Verse {
  verseNumber: string | number;
  sanskrit: string;
  transliteration?: string;
  translation?: Partial<Record<AppLanguage, string>>;
  wordByWord?: string;
  commentary?: string;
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
