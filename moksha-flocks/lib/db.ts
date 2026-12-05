import Dexie, { type Table } from "dexie";

export type JaapSession = {
  id: string;
  mantra: string;
  target: number;
  count: number;
  completed: boolean;
  startedAt: number;
  endedAt?: number;
  durationSeconds: number;
  date: string; // YYYY-MM-DD
  haptic: boolean;
  bell: boolean;
  notes?: string;
};

export type JaapTarget = {
  id?: number;
  mantra: string;
  dailyTarget: number;
  updatedAt: number;
};

export type ReadingProgress = {
  scriptureId: string;
  chapterNumber: string | number;
  verseNumber: string | number;
  updatedAt: number;
};

export type Bookmark = {
  id: string;
  scriptureId: string;
  chapterNumber: string | number;
  verseNumber: string | number;
  label?: string;
  createdAt: number;
};

export type Highlight = {
  id: string;
  scriptureId: string;
  chapterNumber: string | number;
  verseNumber: string | number;
  color: string;
  note?: string;
  createdAt: number;
};

export type Note = {
  id: string;
  scriptureId: string;
  chapterNumber: string | number;
  verseNumber: string | number;
  content: string;
  updatedAt: number;
};

export type JournalEntry = {
  id: string;
  title: string;
  content: string;
  mood?: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
};

export type MeditationSession = {
  id: string;
  type: string;
  durationSeconds: number;
  completed: boolean;
  createdAt: number;
};

export type LekhanEntry = {
  id: string;
  script: string;
  count: number;
  date: string;
  createdAt: number;
};

export type UserPreferences = {
  id: string;
  interfaceLanguage: string;
  scriptureLanguage: string;
  translationLanguage: string;
  theme: "light" | "dark" | "sepia";
  fontSize: number;
  lineSpacing: number;
  margins: number;
  ttsVoice?: string;
  ttsRate: number;
  jaapHaptic: boolean;
  jaapBell: boolean;
  reducedMotion: boolean;
  updatedAt: number;
};

export class MokshaDB extends Dexie {
  jaapSessions!: Table<JaapSession, string>;
  jaapTargets!: Table<JaapTarget, number>;
  readingProgress!: Table<ReadingProgress, [string, string, string]>;
  bookmarks!: Table<Bookmark, string>;
  highlights!: Table<Highlight, string>;
  notes!: Table<Note, string>;
  journalEntries!: Table<JournalEntry, number>;
  meditationSessions!: Table<MeditationSession, number>;
  lekhanEntries!: Table<LekhanEntry, number>;
  userPreferences!: Table<UserPreferences, string>;

  constructor() {
    super("MokshaFlocksDB");
    this.version(1).stores({
      jaapSessions: "id, date, mantra",
      jaapTargets: "++id, mantra",
      readingProgress: "[scriptureId+chapterNumber+verseNumber]",
      bookmarks: "++id, scriptureId",
      highlights: "++id, scriptureId",
      notes: "++id, scriptureId",
      journalEntries: "++id, createdAt",
      meditationSessions: "++id, createdAt",
      lekhanEntries: "++id, date",
      userPreferences: "++id",
    });
  }
}

export const db = new MokshaDB();
