export type ChristianTradition =
  | "All Christians"
  | "Catholic"
  | "Protestant"
  | "Eastern Orthodox"
  | "Oriental Orthodox"
  | "Anglican"
  | "Other"
  | "Prefer not to specify";

export type ThemeMode = "light" | "sepia" | "dark";
export type BibleEditionId = "WEB" | "KJV";
export type HighlightColor = "gold" | "blue" | "wine" | "green";

export interface BibleEditionMeta {
  id: BibleEditionId;
  title: string;
  abbreviation: string;
  language: string;
  publicationYear: string;
  canon: string;
  license: string;
  source: string;
  restrictions: string;
}

export interface BibleVerse {
  verse: number;
  text: string;
  redLetter?: boolean;
  footnote?: string;
}

export interface BibleChapter {
  bookId: string;
  bookName: string;
  testament: "Old Testament" | "New Testament";
  chapter: number;
  edition: BibleEditionId;
  summary: string;
  verses: BibleVerse[];
}

export interface BibleBookMeta {
  id: string;
  name: string;
  testament: "Old Testament" | "New Testament";
  category: string;
  chaptersAvailable: number[];
  totalChapters: number;
}

export interface Prayer {
  id: string;
  title: string;
  tradition: ChristianTradition | "Shared";
  category: "Daily" | "Creed" | "Marian" | "Orthodox" | "Scriptural" | "Peace";
  source: string;
  text: string;
}

export interface RosaryMystery {
  number: number;
  title: string;
  scripture: string;
  fruit: string;
  reflection: string;
}

export interface RosaryMysterySet {
  id: "joyful" | "sorrowful" | "glorious" | "luminous";
  name: string;
  days: string;
  mysteries: RosaryMystery[];
}

export interface Devotional {
  id: string;
  title: string;
  category: string;
  reference: string;
  verseText: string;
  edition: BibleEditionId;
  reflection: string;
  application: string;
  prayer: string;
  attribution: string;
}

export interface TopicGuide {
  id: string;
  topic: string;
  summary: string;
  passages: { reference: string; text: string; edition: BibleEditionId }[];
  reflection: string;
  prayer: string;
}

export interface WorshipTrack {
  id: string;
  title: string;
  tradition: string;
  category: "Hymn" | "Chant" | "Instrumental" | "Meditation";
  durationLabel: string;
  license: string;
  lyricsExcerpt: string;
  toneHz: number;
}
