"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Copy, Volume2, VolumeX } from "lucide-react";
import { useRouter } from "next/navigation";
import { LocalLink, useLocale } from "@/lib/navigation";
import { usePreferencesStore } from "@/lib/stores";
import { LANGUAGES, type AppLanguage, type Chapter, type ScriptureMeta } from "@/lib/content";
import { db } from "@/lib/db";
import { readingPath } from "@/lib/reading-path";
import { ReaderControlsSheet } from "./reader-controls-sheet";
import { VerseCardShare } from "./verse-card-share";

interface ReaderProps {
  scriptureId: string;
  chapterNumber: string;
  verseNumber: string;
  chapter: Chapter;
  scripture: ScriptureMeta;
}

export function Reader({ scriptureId, chapterNumber, verseNumber, chapter, scripture }: ReaderProps) {
  const router = useRouter();
  const locale = useLocale();
  const { prefs, setTranslationLanguage } = usePreferencesStore();
  const [bookmarked, setBookmarked] = useState(false);
  const [status, setStatus] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [mode, setMode] = useState("both");
  const touchX = useRef<number | null>(null);
  const verseIndex = chapter.verses.findIndex((verse) => String(verse.verseNumber) === verseNumber);
  const verse = chapter.verses[verseIndex];
  const id = JSON.stringify([scriptureId, chapterNumber, verseNumber]);
  const language = (prefs?.translationLanguage ?? "en") as AppLanguage;
  const translation = verse.translation?.[language];
  const cite = `${scripture.name} · ${chapter.name} · ${verseNumber}`;

  useEffect(() => {
    let active = true;
    void db.bookmarks.get(id).then((row) => {
      if (active) setBookmarked(Boolean(row));
    }).catch(() => setStatus("Local bookmarks are unavailable."));
    void db.readingProgress.put({ scriptureId, chapterNumber, verseNumber, updatedAt: Date.now() })
      .catch(() => setStatus("Unable to save reading progress."));
    return () => {
      active = false;
      window.speechSynthesis?.cancel();
    };
  }, [id, scriptureId, chapterNumber, verseNumber]);

  async function toggleBookmark() {
    try {
      if (bookmarked) await db.bookmarks.delete(id);
      else await db.bookmarks.put({ id, scriptureId, chapterNumber, verseNumber, label: cite, createdAt: Date.now() });
      setBookmarked(!bookmarked);
      setStatus(bookmarked ? "Bookmark removed." : "Bookmark saved.");
    } catch {
      setStatus("Unable to save bookmark.");
    }
  }

  function toggleSpeech() {
    if (!window.speechSynthesis) {
      setStatus("Device narration is unavailable.");
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const readTranslation = mode === "translation" && translation;
    const utterance = new SpeechSynthesisUtterance(readTranslation || verse.sanskrit);
    utterance.lang = readTranslation ? language : "sa-IN";
    utterance.rate = prefs?.ttsRate ?? 1;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => { setSpeaking(false); setStatus("The device could not narrate this verse."); };
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  const prevVerse = chapter.verses[verseIndex - 1];
  const nextVerse = chapter.verses[verseIndex + 1];

  const cleanSanskrit = verse.sanskrit?.replace(/\n[\t ]*\n+/g, "\n") ?? "";

  return (
    <article
      className="mx-auto max-w-3xl space-y-4 px-3 py-3 sm:space-y-5 sm:p-6"
      onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
        touchX.current = null;
        if (dx < -60 && nextVerse) router.push(`/${locale}${readingPath(scriptureId, chapterNumber, nextVerse.verseNumber)}`);
        if (dx > 60 && prevVerse) router.push(`/${locale}${readingPath(scriptureId, chapterNumber, prevVerse.verseNumber)}`);
      }}
    >
      <nav aria-label="Scripture breadcrumb" className="flex items-center justify-between gap-2">
        <LocalLink href={`/read/${scriptureId}`} className="inline-flex min-h-11 items-center truncate text-sm font-medium text-saffron hover:underline">
          ← {scripture.shortName}
        </LocalLink>
        <ReaderControlsSheet />
      </nav>

      <header className="space-y-0.5">
        <p className="label-small">{scripture.name}</p>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{chapter.name}</h1>
      </header>

      <section className="card space-y-4 px-4 py-5 sm:p-8" style={{ fontSize: prefs?.fontSize, lineHeight: prefs?.lineSpacing }}>
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <h2 className="text-sm font-bold text-saffron">{scriptureId === "bhagavad-gita" ? "Verse" : "Passage"} {verseNumber}</h2>
          {verse.isIntro && <span className="pill-badge text-[10px]">Introduction</span>}
        </div>
        {mode !== "translation" && cleanSanskrit && <p lang="sa" className="verse-sanskrit whitespace-pre-line">{cleanSanskrit}</p>}
        {mode !== "translation" && verse.transliteration && <p className="whitespace-pre-line text-sm italic text-muted">{verse.transliteration}</p>}
        {mode !== "original" && (translation
          ? <p lang={language} className={!cleanSanskrit ? "ebook-prose whitespace-pre-line" : "whitespace-pre-line"}>{translation}</p>
          : <p className="rounded-xl bg-saffron/5 px-3 py-2.5 text-xs leading-relaxed text-muted">No translation is available in this language. Choose another language or read the original.</p>)}
        {mode !== "original" && verse.commentary && (
          <div className="mt-3 border-l-2 border-saffron/40 pl-3.5 text-sm leading-relaxed text-muted whitespace-pre-line">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-saffron">Commentary</p>
            {verse.commentary}
          </div>
        )}
      </section>

      <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Verse actions">
        <button
          className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[10px] font-medium transition-all active:scale-95 min-[360px]:text-[11px] ${
            bookmarked
              ? "border-saffron bg-saffron/15 text-saffron"
              : "border-[var(--border)] bg-[var(--surface)] text-foreground hover:border-saffron/60 hover:bg-saffron/5"
          }`}
          type="button"
          aria-pressed={bookmarked}
          onClick={toggleBookmark}
        >
          <Bookmark size={16} fill={bookmarked ? "currentColor" : "none"} />
          <span>{bookmarked ? "Saved" : "Bookmark"}</span>
        </button>
        <button
          className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[10px] font-medium transition-all active:scale-95 min-[360px]:text-[11px] ${
            speaking
              ? "border-saffron bg-saffron/15 text-saffron"
              : "border-[var(--border)] bg-[var(--surface)] text-foreground hover:border-saffron/60 hover:bg-saffron/5"
          }`}
          type="button"
          onClick={toggleSpeech}
        >
          {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
          <span className="whitespace-nowrap">{speaking ? "Stop voice" : "Read aloud"}</span>
        </button>
        <button
          className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1 text-[10px] font-medium text-foreground transition-all hover:border-saffron/60 hover:bg-saffron/5 active:scale-95 min-[360px]:text-[11px]"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`${cleanSanskrit}\n${cite}\n${location.href}`);
              setStatus("Verse copied.");
            } catch { setStatus("Clipboard is unavailable."); }
          }}
        >
          <Copy size={16} />
          <span className="whitespace-nowrap">Copy verse</span>
        </button>
        <VerseCardShare title={cite} sanskrit={cleanSanskrit} translation={translation || ""} compact />
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-sm">
        <label className="block space-y-1">
          <span className="label-small block">Reading mode</span>
          <select className="select-control text-xs sm:text-sm" value={mode} onChange={(event) => setMode(event.target.value)}>
            <option value="both">Original + Translation</option>
            <option value="original">Original only</option>
            <option value="translation">Translation only</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className="label-small block">Translation</span>
          <select className="select-control text-xs sm:text-sm" value={language} onChange={(event) => setTranslationLanguage(event.target.value as AppLanguage)}>
            {LANGUAGES.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}
          </select>
        </label>
      </div>

      {status && <p role="status" className="text-center text-xs font-medium text-saffron">{status}</p>}

      <nav className="grid grid-cols-2 gap-2.5" aria-label="Verse navigation">
        {prevVerse ? (
          <LocalLink className="btn-outline justify-start px-3.5 text-xs sm:text-sm" href={readingPath(scriptureId, chapterNumber, prevVerse.verseNumber)}>
            <ChevronLeft size={16} /> Previous
          </LocalLink>
        ) : (
          <span />
        )}
        {nextVerse ? (
          <LocalLink className="btn-outline justify-end px-3.5 text-xs sm:text-sm" href={readingPath(scriptureId, chapterNumber, nextVerse.verseNumber)}>
            Next <ChevronRight size={16} />
          </LocalLink>
        ) : (
          <span />
        )}
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <p>Read aloud uses synthetic device narration.</p>
        {(chapter.sourceUrl || scripture.sourceUrl) && (
          <a className="inline-flex min-h-10 items-center underline hover:text-saffron" href={chapter.sourceUrl || scripture.sourceUrl}>
            Source edition
          </a>
        )}
      </div>
    </article>
  );
}
