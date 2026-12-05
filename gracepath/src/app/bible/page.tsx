"use client";

import React, { useEffect, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  Globe,
  Highlighter,
  Minus,
  Plus,
  SlidersHorizontal,
  StickyNote,
  Volume2,
  X,
} from "lucide-react";
import { ALL_66_BOOKS, BIBLE_EDITIONS, getChapter } from "@/data/bible";
import type { BibleChapter, BibleEditionId, HighlightColor } from "@/data/types";
import { useGraceStore } from "@/stores/useGraceStore";
import { speakText, stopSpeaking } from "@/lib/tts";

const HIGHLIGHT_STYLES: Record<HighlightColor, string> = {
  gold: "rgba(184, 154, 96, 0.28)",
  blue: "rgba(36, 59, 83, 0.22)",
  wine: "rgba(114, 47, 55, 0.22)",
  green: "rgba(56, 128, 84, 0.22)",
};

export default function BiblePage() {
  const edition = useGraceStore((s) => s.edition);
  const setEdition = useGraceStore((s) => s.setEdition);
  const fontSize = useGraceStore((s) => s.fontSize);
  const setFontSize = useGraceStore((s) => s.setFontSize);
  const redLetter = useGraceStore((s) => s.redLetter);
  const setRedLetter = useGraceStore((s) => s.setRedLetter);
  const lastBookId = useGraceStore((s) => s.lastBookId);
  const lastChapter = useGraceStore((s) => s.lastChapter);
  const setLastRead = useGraceStore((s) => s.setLastRead);

  const bookmarks = useGraceStore((s) => s.bookmarks);
  const toggleBookmark = useGraceStore((s) => s.toggleBookmark);
  const highlights = useGraceStore((s) => s.highlights);
  const setHighlight = useGraceStore((s) => s.setHighlight);
  const notes = useGraceStore((s) => s.notes);
  const saveNote = useGraceStore((s) => s.saveNote);

  const audio = useGraceStore((s) => s.audio);
  const setAudio = useGraceStore((s) => s.setAudio);

  const [bookId, setBookId] = useState(lastBookId || "psalms");
  const [chapterNum, setChapterNum] = useState(lastChapter || 23);
  const [selectedVerse, setSelectedVerse] = useState<number | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [remoteChapter, setRemoteChapter] = useState<BibleChapter | null>(null);
  const [remoteQuery, setRemoteQuery] = useState("");
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);

  const [loadedBook, setLoadedBook] = useState<{
    bookId: string;
    bookName: string;
    testament: "Old Testament" | "New Testament";
    edition: BibleEditionId;
    chapters: Record<string, { verse: number; text: string }[]>;
  } | null>(null);

  const bookMeta = ALL_66_BOOKS.find((b) => b.id === bookId) || ALL_66_BOOKS[18];
  const localChapter = getChapter(bookId, chapterNum, edition);

  useEffect(() => {
    if (localChapter) return;
    let cancelled = false;
    fetch(`/bibles/${edition.toLowerCase()}/${bookId}.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.chapters) {
          setLoadedBook(data);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [bookId, edition, localChapter]);

  const fullChapterVerses = !localChapter ? loadedBook?.chapters?.[String(chapterNum)] : undefined;
  const fullChapter: BibleChapter | undefined = fullChapterVerses
    ? {
        bookId: loadedBook!.bookId,
        bookName: loadedBook!.bookName,
        testament: loadedBook!.testament,
        chapter: chapterNum,
        edition: loadedBook!.edition,
        summary: localChapter?.summary || `${loadedBook!.bookName} Chapter ${chapterNum} (${loadedBook!.edition})`,
        verses: fullChapterVerses.map((v) => {
          const red = localChapter?.verses.find((lv) => lv.verse === v.verse)?.redLetter;
          return { ...v, redLetter: red };
        }),
      }
    : undefined;

  const activeChapter = remoteChapter || fullChapter || localChapter;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramBook = params.get("book");
    const paramChap = params.get("chapter");
    const paramEd = params.get("edition") as BibleEditionId | null;
    if (paramBook) setBookId(paramBook);
    if (paramChap) setChapterNum(Number(paramChap) || 1);
    if (paramEd === "WEB" || paramEd === "KJV") setEdition(paramEd);
  }, [setEdition]);

  useEffect(() => {
    if (localChapter) {
      setRemoteChapter(null);
      setLastRead(localChapter.bookId, localChapter.chapter);
    }
  }, [bookId, chapterNum, localChapter, setLastRead]);

  const handleSelectBook = (newBookId: string) => {
    setRemoteChapter(null);
    setBookId(newBookId);
    setChapterNum(1);
    setSelectedVerse(null);
  };

  const handleListenChapter = () => {
    if (!activeChapter) return;
    if (audio.isPlaying) {
      stopSpeaking();
      setAudio({ isPlaying: false, activeVerse: null });
      return;
    }

    const verses = activeChapter.verses;
    let idx = 0;

    const playNext = () => {
      if (idx >= verses.length) {
        setAudio({ isPlaying: false, activeVerse: null });
        return;
      }
      const v = verses[idx];
      setAudio({
        title: `${activeChapter.bookName} ${activeChapter.chapter}`,
        subtitle: `${activeChapter.edition} • Verse ${v.verse}`,
        isPlaying: true,
        activeVerse: v.verse,
      });
      speakText(v.text, {
        rate: audio.rate,
        onEnd: () => {
          idx += 1;
          playNext();
        },
        onError: () => setAudio({ isPlaying: false, activeVerse: null }),
      });
    };

    playNext();
  };

  const handleCopyVerse = async (verseNum: number, text: string) => {
    if (!activeChapter) return;
    const formatted = `${activeChapter.bookName} ${activeChapter.chapter}:${verseNum} (${activeChapter.edition}) — "${text}"`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedKey(`${verseNum}`);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleLoadOnlineChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = remoteQuery.trim();
    if (!q) return;
    setRemoteLoading(true);
    setRemoteError(null);
    try {
      const translation = edition.toLowerCase();
      const res = await fetch(
        `https://bible-api.com/${encodeURIComponent(q)}?translation=${translation}`
      );
      if (!res.ok) throw new Error("Passage not found. Try e.g. 'Isaiah 40' or 'Luke 15'.");
      const data = await res.json();
      if (!Array.isArray(data.verses) || data.verses.length === 0) {
        throw new Error("No verses returned for that reference.");
      }
      const first = data.verses[0];
      setRemoteChapter({
        bookId: String(first.book_id || q).toLowerCase(),
        bookName: first.book_name || q,
        testament: "New Testament",
        chapter: Number(first.chapter) || 1,
        edition,
        summary: `Loaded from public-domain ${edition} API (${data.reference})`,
        verses: data.verses.map((v: { verse: number; text: string }) => ({
          verse: v.verse,
          text: String(v.text).trim(),
        })),
      });
      setSelectedVerse(null);
    } catch (err) {
      setRemoteError(err instanceof Error ? err.message : "Failed to load chapter.");
    } finally {
      setRemoteLoading(false);
    }
  };

  const editionMeta = BIBLE_EDITIONS.find((e) => e.id === edition) || BIBLE_EDITIONS[0];

  return (
    <div className="space-y-4">
      {/* Compact 1-Row Controls Bar */}
      <section
        aria-label="Bible controls"
        className="rounded-2xl border p-2.5 flex items-center gap-2"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <select
          aria-label="Select book"
          value={bookId}
          onChange={(e) => handleSelectBook(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border px-2.5 py-2 text-sm min-h-[44px]"
          style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
        >
          {ALL_66_BOOKS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Select chapter"
          value={chapterNum}
          onChange={(e) => {
            setRemoteChapter(null);
            setChapterNum(Number(e.target.value));
            setSelectedVerse(null);
          }}
          className="w-24 shrink-0 rounded-xl border px-2 py-2 text-sm min-h-[44px]"
          style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
        >
          {Array.from({ length: bookMeta.totalChapters }, (_, idx) => idx + 1).map((c) => (
            <option key={c} value={c}>
              Ch {c}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleListenChapter}
          aria-label={audio.isPlaying ? "Stop audio" : "Listen to chapter"}
          className="shrink-0 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-medium min-h-[44px]"
          style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
        >
          <Volume2 className="w-4 h-4" />
          <span className="hidden sm:inline">{audio.isPlaying ? "Stop" : "Listen"}</span>
        </button>

        <button
          type="button"
          onClick={() => setOptionsOpen(true)}
          aria-label="Aa · Options"
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold min-h-[44px]"
          style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Aa</span>
        </button>
      </section>

      {/* Aa · Options Bottom Sheet */}
      {optionsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reader options"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border p-5 space-y-4 shadow-2xl"
            style={{
              backgroundColor: "var(--gp-surface)",
              borderColor: "var(--gp-border)",
              paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Reader Options</h2>
              <button
                type="button"
                onClick={() => setOptionsOpen(false)}
                aria-label="Close options"
                className="p-2 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-medium block mb-1.5" style={{ color: "var(--gp-muted)" }}>
                  Bible Edition
                </span>
                <select
                  aria-label="Select Bible edition"
                  value={edition}
                  onChange={(e) => setEdition(e.target.value as BibleEditionId)}
                  className="w-full rounded-xl border px-3 py-2 text-sm min-h-[44px]"
                  style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
                >
                  {BIBLE_EDITIONS.map((ed) => (
                    <option key={ed.id} value={ed.id}>
                      {ed.abbreviation} — {ed.title}
                    </option>
                  ))}
                </select>
              </label>

              <div className="text-xs">
                <span className="font-medium block mb-1.5" style={{ color: "var(--gp-muted)" }}>
                  Text Size
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFontSize(fontSize - 2)}
                    aria-label="Decrease font size"
                    className="p-2 rounded-xl border min-w-[44px] min-h-[44px] flex items-center justify-center"
                    style={{ borderColor: "var(--gp-border)" }}
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-xs flex-1 text-center font-medium">{fontSize}px</span>
                  <button
                    type="button"
                    onClick={() => setFontSize(fontSize + 2)}
                    aria-label="Increase font size"
                    className="p-2 rounded-xl border min-w-[44px] min-h-[44px] flex items-center justify-center"
                    style={{ borderColor: "var(--gp-border)" }}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border px-3.5 py-2.5" style={{ borderColor: "var(--gp-border)" }}>
              <div>
                <div className="text-sm font-medium">Red Letter</div>
                <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
                  Highlight words of Jesus in crimson
                </div>
              </div>
              <button
                type="button"
                aria-pressed={redLetter}
                onClick={() => setRedLetter(!redLetter)}
                className="px-3.5 py-2 rounded-xl border text-xs font-semibold min-h-[40px]"
                style={{
                  borderColor: redLetter ? "var(--gp-wine)" : "var(--gp-border)",
                  backgroundColor: redLetter ? "var(--gp-wine)" : "var(--gp-bg)",
                  color: redLetter ? "#FFF9F0" : "var(--gp-muted)",
                }}
              >
                {redLetter ? "On" : "Off"}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                handleLoadOnlineChapter(e);
                setOptionsOpen(false);
              }}
              className="space-y-2 pt-1"
            >
              <label className="block text-xs font-medium" style={{ color: "var(--gp-muted)" }}>
                Load any chapter online (public-domain API)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={remoteQuery}
                  onChange={(e) => setRemoteQuery(e.target.value)}
                  placeholder="e.g., Isaiah 40, Luke 15"
                  className="flex-1 min-w-0 rounded-xl border px-3 py-2 text-xs min-h-[44px]"
                  style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
                />
                <button
                  type="submit"
                  disabled={remoteLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium min-h-[44px]"
                  style={{ borderColor: "var(--gp-border)" }}
                >
                  <Globe className="w-3.5 h-3.5" />
                  {remoteLoading ? "Loading..." : "Load"}
                </button>
              </div>
              {remoteError && (
                <p className="text-xs" style={{ color: "var(--gp-wine)" }}>
                  {remoteError}
                </p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Scripture Content */}
      {activeChapter && (
        <article
          className="rounded-2xl border p-5 sm:p-7 space-y-4"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <header className="border-b pb-3" style={{ borderColor: "var(--gp-border)" }}>
            <div className="flex items-center justify-between gap-2">
              <h1 className="font-display text-2xl font-semibold">
                {activeChapter.bookName} {activeChapter.chapter}
              </h1>
              <span className="text-xs px-2.5 py-1 rounded-full" style={{ backgroundColor: "var(--gp-surface-alt)" }}>
                {activeChapter.edition}
              </span>
            </div>
            <p className="text-xs mt-1" style={{ color: "var(--gp-muted)" }}>
              {activeChapter.summary}
            </p>
          </header>

          <div className="space-y-3 font-reading" style={{ fontSize: `${fontSize}px`, lineHeight: 1.7 }}>
            {activeChapter.verses.map((v) => {
              const verseKey = `${activeChapter.edition}:${activeChapter.bookId}:${activeChapter.chapter}:${v.verse}`;
              const isBookmarked = bookmarks.some((b) => b.id === verseKey);
              const hl = highlights[verseKey];
              const existingNote = notes[verseKey];
              const isSelected = selectedVerse === v.verse;
              const isSpeaking = audio.isPlaying && audio.activeVerse === v.verse;

              return (
                <div
                  key={v.verse}
                  className="rounded-xl p-2 -mx-2 transition-colors"
                  style={{
                    backgroundColor: isSpeaking
                      ? "rgba(184, 154, 96, 0.25)"
                      : hl
                      ? HIGHLIGHT_STYLES[hl]
                      : "transparent",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVerse(isSelected ? null : v.verse);
                      setNoteDraft(existingNote?.text || "");
                    }}
                    className="text-left w-full"
                  >
                    <sup
                      className="font-sans text-xs font-semibold mr-1.5 select-none"
                      style={{ color: "var(--gp-gold)" }}
                    >
                      {v.verse}
                    </sup>
                    <span
                      style={{
                        color: redLetter && v.redLetter ? "var(--gp-wine)" : "inherit",
                      }}
                    >
                      {v.text}
                    </span>
                    {isBookmarked && (
                      <Bookmark
                        className="inline w-3.5 h-3.5 ml-1.5"
                        style={{ color: "var(--gp-gold)" }}
                      />
                    )}
                    {existingNote && (
                      <StickyNote
                        className="inline w-3.5 h-3.5 ml-1"
                        style={{ color: "var(--gp-blue)" }}
                      />
                    )}
                  </button>

                  {isSelected && (
                    <div
                      className="mt-3 p-3 rounded-xl border font-sans text-xs space-y-2.5"
                      style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            toggleBookmark({
                              id: verseKey,
                              bookId: activeChapter.bookId,
                              bookName: activeChapter.bookName,
                              chapter: activeChapter.chapter,
                              verse: v.verse,
                              text: v.text,
                              edition: activeChapter.edition,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border min-h-[36px]"
                          style={{ borderColor: "var(--gp-border)" }}
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                          {isBookmarked ? "Bookmarked" : "Bookmark"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyVerse(v.verse, v.text)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border min-h-[36px]"
                          style={{ borderColor: "var(--gp-border)" }}
                        >
                          {copiedKey === `${v.verse}` ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedKey === `${v.verse}` ? "Copied" : "Copy"}
                        </button>

                        <div className="inline-flex items-center gap-1">
                          <Highlighter className="w-3.5 h-3.5 mr-0.5" />
                          {(["gold", "blue", "wine", "green"] as HighlightColor[]).map((c) => (
                            <button
                              key={c}
                              type="button"
                              aria-label={`Highlight ${c}`}
                              onClick={() => setHighlight(verseKey, hl === c ? null : c)}
                              className="w-6 h-6 rounded-full border"
                              style={{
                                backgroundColor: HIGHLIGHT_STYLES[c],
                                borderColor: hl === c ? "var(--gp-text)" : "var(--gp-border)",
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add a personal study note (saved locally)..."
                          className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs min-h-[36px]"
                          style={{
                            backgroundColor: "var(--gp-surface)",
                            borderColor: "var(--gp-border)",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            saveNote(
                              verseKey,
                              `${activeChapter.bookName} ${activeChapter.chapter}:${v.verse}`,
                              noteDraft
                            )
                          }
                          className="px-3 py-1.5 rounded-lg font-medium min-h-[36px]"
                          style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <footer className="border-t pt-3 text-xs" style={{ borderColor: "var(--gp-border)", color: "var(--gp-muted)" }}>
            <strong>License &amp; Provenance:</strong> {editionMeta.title} ({editionMeta.abbreviation}) — {editionMeta.license}.
          </footer>
        </article>
      )}
    </div>
  );
}
