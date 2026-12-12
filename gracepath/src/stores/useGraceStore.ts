"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BibleEditionId, HighlightColor, ThemeMode } from "@/data/types";

export const DEFAULT_AI_WORKER_URL =
  process.env.NEXT_PUBLIC_GRACEPATH_AI_URL ||
  "https://gracepath-ai-worker.plant-currency-6c1.workers.dev";

export interface BookmarkItem {
  id: string; // e.g. "WEB:psalms:23:1"
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  edition: BibleEditionId;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  reference: string;
  text: string;
  updatedAt: string;
}

export interface NotePadNote {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  tag: string;
  answered: boolean;
  createdAt: string;
}

export type UiLanguage = "en" | "es" | "hi" | "pt" | "fr";

export interface AudioState {
  title: string;
  subtitle: string;
  isPlaying: boolean;
  rate: number;
  activeVerse: number | null;
}

interface GraceState {
  onboardingDone: boolean;
  edition: BibleEditionId;
  theme: ThemeMode;
  fontSize: number;
  redLetter: boolean;
  readingGoalMinutes: number;

  lastBookId: string;
  lastChapter: number;
  chaptersRead: string[];

  bookmarks: BookmarkItem[];
  highlights: Record<string, HighlightColor>;
  notes: Record<string, NoteItem>;

  rosarySet: "joyful" | "sorrowful" | "glorious" | "luminous";
  rosaryBead: number;

  jesusPrayerCount: number;
  jesusPrayerTarget: number;
  jesusPrayerTotalSessions: number;

  language: UiLanguage;
  readingPlanProgress: Record<string, number[]>;
  journalEntries: JournalEntry[];
  notePadNotes: NotePadNote[];
  routineChecks: Record<string, string[]>;
  memorizationMastered: string[];
  chapletBead: number;
  novenaDay: number;
  meditationSessions: number;
  quizBestScore: number;

  aiWorkerUrl: string;
  aiConsentGranted: boolean;

  audio: AudioState;

  setOnboardingDone: (done: boolean) => void;
  setEdition: (edition: BibleEditionId) => void;
  setTheme: (theme: ThemeMode) => void;
  setFontSize: (size: number) => void;
  setRedLetter: (enabled: boolean) => void;
  setReadingGoalMinutes: (mins: number) => void;
  setLastRead: (bookId: string, chapter: number) => void;

  toggleBookmark: (item: Omit<BookmarkItem, "createdAt">) => void;
  setHighlight: (verseKey: string, color: HighlightColor | null) => void;
  saveNote: (verseKey: string, reference: string, text: string) => void;

  setRosarySet: (setId: "joyful" | "sorrowful" | "glorious" | "luminous") => void;
  setRosaryBead: (bead: number) => void;

  incrementJesusPrayer: () => void;
  resetJesusPrayer: () => void;
  setJesusPrayerTarget: (target: number) => void;

  setLanguage: (lang: UiLanguage) => void;
  togglePlanDay: (planId: string, day: number) => void;
  addJournalEntry: (entry: Omit<JournalEntry, "id" | "createdAt" | "answered">) => void;
  toggleJournalAnswered: (id: string) => void;
  deleteJournalEntry: (id: string) => void;
  addNotePadNote: (note: Pick<NotePadNote, "title" | "body">) => string;
  updateNotePadNote: (id: string, patch: Partial<Pick<NotePadNote, "title" | "body">>) => void;
  deleteNotePadNote: (id: string) => void;
  toggleRoutineItem: (dateKey: string, itemId: string) => void;
  toggleMemorized: (cardId: string) => void;
  setChapletBead: (bead: number) => void;
  setNovenaDay: (day: number) => void;
  incrementMeditationSessions: () => void;
  setQuizBestScore: (score: number) => void;

  setAiWorkerUrl: (url: string) => void;
  setAiConsentGranted: (granted: boolean) => void;

  setAudio: (patch: Partial<AudioState>) => void;
  exportUserData: () => string;
  importUserData: (json: string) => boolean;
  resetAllData: () => void;
}

const INITIAL_DATA = {
  onboardingDone: false,
  edition: "WEB" as BibleEditionId,
  theme: "light" as ThemeMode,
  fontSize: 18,
  redLetter: true,
  readingGoalMinutes: 10,
  lastBookId: "psalms",
  lastChapter: 23,
  chaptersRead: ["psalms:23"],
  bookmarks: [] as BookmarkItem[],
  highlights: {} as Record<string, HighlightColor>,
  notes: {} as Record<string, NoteItem>,
  rosarySet: "joyful" as const,
  rosaryBead: 0,
  jesusPrayerCount: 0,
  jesusPrayerTarget: 33,
  jesusPrayerTotalSessions: 0,
  language: "en" as UiLanguage,
  readingPlanProgress: {} as Record<string, number[]>,
  journalEntries: [] as JournalEntry[],
  notePadNotes: [] as NotePadNote[],
  routineChecks: {} as Record<string, string[]>,
  memorizationMastered: [] as string[],
  chapletBead: 0,
  novenaDay: 1,
  meditationSessions: 0,
  quizBestScore: 0,
  aiWorkerUrl: DEFAULT_AI_WORKER_URL,
  aiConsentGranted: false,
};

export const useGraceStore = create<GraceState>()(
  persist(
    (set, get) => ({
      ...INITIAL_DATA,
      audio: {
        title: "Psalm 23",
        subtitle: "World English Bible",
        isPlaying: false,
        rate: 1,
        activeVerse: null,
      },

      setOnboardingDone: (onboardingDone) => set({ onboardingDone }),
      setEdition: (edition) => set({ edition }),
      setTheme: (theme) => set({ theme }),
      setFontSize: (fontSize) => set({ fontSize: Math.min(28, Math.max(14, fontSize)) }),
      setRedLetter: (redLetter) => set({ redLetter }),
      setReadingGoalMinutes: (readingGoalMinutes) => set({ readingGoalMinutes }),

      setLastRead: (lastBookId, lastChapter) =>
        set((state) => {
          const key = `${lastBookId}:${lastChapter}`;
          const chaptersRead = state.chaptersRead.includes(key)
            ? state.chaptersRead
            : [...state.chaptersRead, key];
          return { lastBookId, lastChapter, chaptersRead };
        }),

      toggleBookmark: (item) =>
        set((state) => {
          const exists = state.bookmarks.some((b) => b.id === item.id);
          return {
            bookmarks: exists
              ? state.bookmarks.filter((b) => b.id !== item.id)
              : [{ ...item, createdAt: new Date().toISOString() }, ...state.bookmarks],
          };
        }),

      setHighlight: (verseKey, color) =>
        set((state) => {
          const next = { ...state.highlights };
          if (color === null) {
            delete next[verseKey];
          } else {
            next[verseKey] = color;
          }
          return { highlights: next };
        }),

      saveNote: (verseKey, reference, text) =>
        set((state) => {
          const next = { ...state.notes };
          if (!text.trim()) {
            delete next[verseKey];
          } else {
            next[verseKey] = {
              id: verseKey,
              reference,
              text: text.trim(),
              updatedAt: new Date().toISOString(),
            };
          }
          return { notes: next };
        }),

      setRosarySet: (rosarySet) => set({ rosarySet, rosaryBead: 0 }),
      setRosaryBead: (rosaryBead) => set({ rosaryBead: Math.max(0, Math.min(59, rosaryBead)) }),

      incrementJesusPrayer: () =>
        set((state) => {
          const nextCount = state.jesusPrayerCount + 1;
          const completed = nextCount >= state.jesusPrayerTarget;
          return {
            jesusPrayerCount: completed ? 0 : nextCount,
            jesusPrayerTotalSessions: completed
              ? state.jesusPrayerTotalSessions + 1
              : state.jesusPrayerTotalSessions,
          };
        }),

      resetJesusPrayer: () => set({ jesusPrayerCount: 0 }),
      setJesusPrayerTarget: (jesusPrayerTarget) =>
        set({ jesusPrayerTarget: Math.max(1, jesusPrayerTarget), jesusPrayerCount: 0 }),

      setLanguage: (language) => set({ language }),
      togglePlanDay: (planId, day) =>
        set((state) => {
          const current = state.readingPlanProgress[planId] || [];
          const next = current.includes(day) ? current.filter((d) => d !== day) : [...current, day];
          return { readingPlanProgress: { ...state.readingPlanProgress, [planId]: next } };
        }),
      addJournalEntry: (entry) =>
        set((state) => ({
          journalEntries: [
            {
              ...entry,
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              answered: false,
              createdAt: new Date().toISOString(),
            },
            ...state.journalEntries,
          ],
        })),
      toggleJournalAnswered: (id) =>
        set((state) => ({
          journalEntries: state.journalEntries.map((e) =>
            e.id === id ? { ...e, answered: !e.answered } : e
          ),
        })),
      deleteJournalEntry: (id) =>
        set((state) => ({
          journalEntries: state.journalEntries.filter((e) => e.id !== id),
        })),
      addNotePadNote: ({ title, body }) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const timestamp = new Date().toISOString();
        set((state) => ({
          notePadNotes: [
            { id, title, body, createdAt: timestamp, updatedAt: timestamp },
            ...state.notePadNotes,
          ],
        }));
        return id;
      },
      updateNotePadNote: (id, patch) =>
        set((state) => ({
          notePadNotes: state.notePadNotes.map((note) =>
            note.id === id ? { ...note, ...patch, updatedAt: new Date().toISOString() } : note
          ),
        })),
      deleteNotePadNote: (id) =>
        set((state) => ({
          notePadNotes: state.notePadNotes.filter((note) => note.id !== id),
        })),
      toggleRoutineItem: (dateKey, itemId) =>
        set((state) => {
          const current = state.routineChecks[dateKey] || [];
          const next = current.includes(itemId)
            ? current.filter((i) => i !== itemId)
            : [...current, itemId];
          return { routineChecks: { ...state.routineChecks, [dateKey]: next } };
        }),
      toggleMemorized: (cardId) =>
        set((state) => ({
          memorizationMastered: state.memorizationMastered.includes(cardId)
            ? state.memorizationMastered.filter((id) => id !== cardId)
            : [...state.memorizationMastered, cardId],
        })),
      setChapletBead: (chapletBead) => set({ chapletBead: Math.max(0, Math.min(59, chapletBead)) }),
      setNovenaDay: (novenaDay) => set({ novenaDay: Math.max(1, Math.min(9, novenaDay)) }),
      incrementMeditationSessions: () =>
        set((state) => ({ meditationSessions: state.meditationSessions + 1 })),
      setQuizBestScore: (score) =>
        set((state) => ({ quizBestScore: Math.max(state.quizBestScore, score) })),

      setAiWorkerUrl: (aiWorkerUrl) => set({ aiWorkerUrl: aiWorkerUrl.trim() }),
      setAiConsentGranted: (aiConsentGranted) => set({ aiConsentGranted }),

      setAudio: (patch) => set((state) => ({ audio: { ...state.audio, ...patch } })),

      exportUserData: () => {
        const s = get();
        return JSON.stringify(
          {
            version: 1,
            exportedAt: new Date().toISOString(),
            edition: s.edition,
            theme: s.theme,
            fontSize: s.fontSize,
            redLetter: s.redLetter,
            readingGoalMinutes: s.readingGoalMinutes,
            lastBookId: s.lastBookId,
            lastChapter: s.lastChapter,
            chaptersRead: s.chaptersRead,
            bookmarks: s.bookmarks,
            highlights: s.highlights,
            notes: s.notes,
            rosarySet: s.rosarySet,
            rosaryBead: s.rosaryBead,
            jesusPrayerCount: s.jesusPrayerCount,
            jesusPrayerTarget: s.jesusPrayerTarget,
            jesusPrayerTotalSessions: s.jesusPrayerTotalSessions,
          },
          null,
          2
        );
      },

      importUserData: (json) => {
        try {
          const parsed = JSON.parse(json) as Partial<GraceState>;
          if (!parsed || typeof parsed !== "object") return false;
          set({
            edition: parsed.edition || "WEB",
            theme: parsed.theme || "light",
            fontSize: typeof parsed.fontSize === "number" ? parsed.fontSize : 18,
            redLetter: typeof parsed.redLetter === "boolean" ? parsed.redLetter : true,
            bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
            highlights: parsed.highlights || {},
            notes: parsed.notes || {},
            chaptersRead: Array.isArray(parsed.chaptersRead) ? parsed.chaptersRead : [],
          });
          return true;
        } catch {
          return false;
        }
      },

      resetAllData: () => set({ ...INITIAL_DATA }),
    }),
    {
      name: "gracepath-storage-v1",
      partialize: (state) => {
        const { audio: _audio, ...persisted } = state;
        return persisted;
      },
    }
  )
);
