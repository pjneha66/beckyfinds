"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, ChevronLeft, ChevronRight } from "lucide-react";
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

  return (
    <article
      className="mx-auto max-w-3xl space-y-5 p-4"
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
        <LocalLink href={`/read/${scriptureId}`} className="inline-flex min-h-12 items-center text-sm font-medium text-saffron hover:underline">{scripture.name}</LocalLink>
        <ReaderControlsSheet />
      </nav>
      <h1 className="text-2xl font-bold">{chapter.name}</h1>
      <div className="flex flex-wrap gap-2">
        <button className="btn-outline" type="button" aria-pressed={bookmarked} onClick={toggleBookmark}>
          <Bookmark size={16} fill={bookmarked ? "currentColor" : "none"} /> {bookmarked ? "Saved" : "Bookmark"}
        </button>
        <button className="btn-outline" type="button" onClick={toggleSpeech}>{speaking ? "Stop voice" : "Read aloud"}</button>
        <button className="btn-outline" type="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(`${verse.sanskrit}\n${cite}\n${location.href}`);
            setStatus("Verse copied.");
          } catch { setStatus("Clipboard is unavailable."); }
        }}>Copy verse</button>
      </div>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col">Reading mode
          <select className="min-h-11 bg-transparent" value={mode} onChange={(event) => setMode(event.target.value)}>
            <option value="both">Original and translation</option>
            <option value="original">Original only</option>
            <option value="translation">Translation only</option>
          </select>
        </label>
        <label className="flex flex-col">Translation
          <select className="min-h-12 bg-transparent" value={language} onChange={(event) => setTranslationLanguage(event.target.value as AppLanguage)}>
            {LANGUAGES.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}
          </select>
        </label>
        <VerseCardShare title={cite} sanskrit={verse.sanskrit || ""} translation={translation || ""} />
      </div>
      <section className="card space-y-4 sm:p-8" style={{ fontSize: prefs?.fontSize, lineHeight: prefs?.lineSpacing }}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-saffron">{scriptureId === "bhagavad-gita" ? "Verse" : "Passage"} {verseNumber}</h2>
          {verse.isIntro && <span className="pill-badge text-[10px]">Introduction</span>}
        </div>
        {mode !== "translation" && verse.sanskrit && <p lang="sa" className="verse-sanskrit whitespace-pre-line">{verse.sanskrit}</p>}
        {mode !== "translation" && verse.transliteration && <p className="whitespace-pre-line italic">{verse.transliteration}</p>}
        {mode !== "original" && (translation
          ? <p lang={language} className={!verse.sanskrit ? "ebook-prose whitespace-pre-line" : "whitespace-pre-line"}>{translation}</p>
          : <p className="text-sm text-muted">No translation is available in this language. Choose another language or read the original.</p>)}
        {mode !== "original" && verse.commentary && (
          <div className="mt-3 border-l-2 border-saffron/40 pl-4 text-sm leading-relaxed text-muted whitespace-pre-line">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-saffron">Commentary</p>
            {verse.commentary}
          </div>
        )}
      </section>
      {(chapter.sourceUrl || scripture.sourceUrl) && <a className="inline-flex min-h-11 items-center underline" href={chapter.sourceUrl || scripture.sourceUrl}>Source edition</a>}
      <p className="text-sm text-muted">Read aloud uses synthetic device narration.</p>
      <p role="status" className="text-sm">{status}</p>
      <nav className="flex flex-wrap justify-between gap-3" aria-label="Verse navigation">
        {chapter.verses[verseIndex - 1] && <LocalLink className="btn-outline" href={readingPath(scriptureId, chapterNumber, chapter.verses[verseIndex - 1].verseNumber)}><ChevronLeft size={16} /> Previous</LocalLink>}
        {chapter.verses[verseIndex + 1] && <LocalLink className="btn-outline ml-auto" href={readingPath(scriptureId, chapterNumber, chapter.verses[verseIndex + 1].verseNumber)}>Next <ChevronRight size={16} /></LocalLink>}
      </nav>
    </article>
  );
}
