"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LocalLink, useLocale } from "@/lib/navigation";
import { type ChapterEntry } from "@/lib/data";
import { bookPath, chapterPath, readingPath } from "@/lib/reading-path";
import type { ScriptureMeta, Verse } from "@/lib/content";
import { Reader } from "./reader";
import { BookReader, ChapterText, fetchChapter } from "./book-reader";
import { ReaderControlsSheet } from "./reader-controls-sheet";

export function ScriptureBrowser({ scripture, chapters }: { scripture: ScriptureMeta; chapters: ChapterEntry[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const chapterId = params.get("chapter");
  const entry = chapters.find(({ id }) => id === chapterId);
  const requestedVerse = params.get("verse");
  const [group, setGroup] = useState(chapters[0].group);
  const [loaded, setLoaded] = useState<{ url: string; verses: Verse[]; bytes: number }>();
  const [failed, setFailed] = useState("");
  const [saved, setSaved] = useState("");
  const touchX = useRef<number | null>(null);
  const url = entry ? `/content/${scripture.id}/${entry.id}.json` : "";

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    if (!entry) return;
    void fetchChapter(scripture.id, entry, controller.signal).then((data) => {
      if (!controller.signal.aborted) setLoaded(data);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(url);
    });
    return () => controller.abort();
  }, [entry, scripture.id, url]);

  if (params.get("mode") === "book") return <BookReader scripture={scripture} chapters={chapters} />;

  if (entry) {
    const chapterIndex = chapters.indexOf(entry);
    const previous = chapters[chapterIndex - 1];
    const next = chapters[chapterIndex + 1];
    const chapter = loaded?.url === url ? { ...entry, chapterNumber: entry.id, verses: loaded.verses } : null;
    const fullChapter = !requestedVerse || params.get("view") === "chapter";
    const verse = requestedVerse ?? String(entry.first);
    const verseHref = readingPath(scripture.id, entry.id, verse);
    const chapterHref = requestedVerse ? `${verseHref}&view=chapter` : chapterPath(scripture.id, entry.id);
    const tabStyle = "inline-flex min-h-11 items-center justify-center px-4 py-2";
    if (!chapter) return (
      <div className="mx-auto min-h-[38rem] max-w-3xl space-y-4 p-4" role="status">
        {failed === url ? (
          <p className="card text-sm">Chapter unavailable. Reconnect or open a downloaded chapter.</p>
        ) : (
          <div className="card space-y-3">
            <p className="text-sm text-muted">Opening chapter…</p>
            <div className="h-6 w-2/3 animate-pulse rounded bg-sand dark:bg-white/10" />
            <div className="h-4 w-full animate-pulse rounded bg-sand dark:bg-white/10" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-sand dark:bg-white/10" />
          </div>
        )}
      </div>
    );
    if (!fullChapter && !chapter.verses.some(({ verseNumber }) => String(verseNumber) === verse)) {
      return <div className="mx-auto max-w-3xl space-y-3 p-4">
        <p role="status">This passage is unavailable in this edition.</p>
        <LocalLink className="btn-outline" href={chapterPath(scripture.id, entry.id)}>Open chapter</LocalLink>
      </div>;
    }
    return (
      <>
        <div className="mx-auto max-w-3xl px-3 pt-3 sm:px-4 sm:pt-4">
          <nav
            aria-label="Reader view"
            className="grid grid-cols-2 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1"
          >
            <LocalLink
              href={chapterHref}
              aria-current={fullChapter ? "page" : undefined}
              className={`${tabStyle} rounded-xl text-xs font-semibold transition-all sm:text-sm ${
                fullChapter ? "bg-maroon text-white shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              Full chapter
            </LocalLink>
            <LocalLink
              href={verseHref}
              aria-current={!fullChapter ? "page" : undefined}
              className={`${tabStyle} rounded-xl text-xs font-semibold transition-all sm:text-sm ${
                !fullChapter ? "bg-maroon text-white shadow-sm" : "text-muted hover:text-foreground"
              }`}
            >
              Single verse
            </LocalLink>
          </nav>
        </div>
        {!fullChapter ? (
          <Reader
            key={`${entry.id}/${verse}`}
            scriptureId={scripture.id}
            chapterNumber={entry.id}
            verseNumber={verse}
            scripture={scripture}
            chapter={chapter}
          />
        ) : (
          <article
            className="mx-auto max-w-3xl space-y-3 px-3 py-3 sm:space-y-4 sm:p-4"
            onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
            onTouchEnd={(e) => {
              if (touchX.current === null) return;
              const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
              touchX.current = null;
              if (dx < -60 && next) router.push(`/${locale}${chapterPath(scripture.id, next.id)}`);
              if (dx > 60 && previous) router.push(`/${locale}${chapterPath(scripture.id, previous.id)}`);
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <LocalLink href={`/read/${scripture.id}`} className="inline-flex min-h-11 items-center text-sm font-medium text-saffron hover:underline">
                ← Table of contents
              </LocalLink>
              <ReaderControlsSheet />
            </div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{scripture.name}</h1>
            <ChapterText entry={entry} verses={chapter.verses} scripture={scripture} />
            <a href={entry.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-xs text-muted underline hover:text-saffron">
              Source edition
            </a>
          </article>
        )}
        <div className="mx-auto max-w-3xl space-y-3 px-3 pb-4 sm:space-y-4 sm:p-4">
          {next && (
            <div className="card flex flex-col gap-3 border-saffron/30 bg-saffron/5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-saffron">Chapter Complete</p>
                <p className="text-sm font-medium">Continue to {next.name}</p>
              </div>
              <LocalLink className="btn-primary w-full sm:w-auto" href={chapterPath(scripture.id, next.id)}>
                Continue to next chapter →
              </LocalLink>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
            {previous ? (
              <LocalLink className="btn-outline px-3 text-xs sm:text-sm" href={chapterPath(scripture.id, previous.id)}>
                Previous chapter
              </LocalLink>
            ) : (
              <span className="hidden sm:hidden" />
            )}
            {next && (
              <LocalLink className={`btn-outline px-3 text-xs sm:text-sm ${!previous ? "col-span-2 sm:col-span-1" : ""}`} href={chapterPath(scripture.id, next.id)}>
                Next chapter
              </LocalLink>
            )}
            {loaded && typeof caches !== "undefined" && (
              <button
                className="btn-outline col-span-2 text-xs sm:col-span-1 sm:text-sm"
                onClick={async () => {
                  try {
                    const cache = await caches.open("moksha-chapters-v1");
                    await cache.add(url);
                    setSaved(url);
                  } catch {
                    setSaved("unavailable");
                  }
                }}
              >
                {saved === url ? "Chapter downloaded" : `Download chapter (${Math.ceil(loaded.bytes / 1024)} KB)`}
              </button>
            )}
            {saved === "unavailable" && <p role="status" className="col-span-2 text-xs text-muted">Unable to download this chapter.</p>}
          </div>
        </div>
      </>
    );
  }

  const volumes = [...new Set(chapters.map((chapter) => chapter.group))];

  return (
    <section className="mx-auto max-w-4xl space-y-5 px-3 py-3.5 sm:space-y-6 sm:px-6 sm:py-6">
      <LocalLink href="/read" className="inline-flex min-h-11 items-center text-sm font-medium text-saffron hover:underline">
        ← Scripture library
      </LocalLink>

      <header className="card space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="pill-badge">{scripture.kind === "ebook" ? "Public Domain Ebook" : "Sacred Scripture"}</span>
          <span className="text-xs text-muted tabular-nums">{chapters.length} chapters</span>
        </div>
        <div className="flex items-start gap-3.5">
          {scripture.coverImage && (
            <img
              src={scripture.coverImage}
              alt={scripture.name}
              width={72}
              height={108}
              className="aspect-[2/3] w-[76px] shrink-0 rounded-xl border border-[var(--border)] object-cover shadow-md sm:w-24"
            />
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-xl font-bold leading-tight tracking-tight sm:text-3xl">{scripture.name}</h1>
            {scripture.nameNative && <p lang="sa" className="serif-hi text-base text-saffron sm:text-xl">{scripture.nameNative}</p>}
            <p className="text-xs leading-relaxed text-muted sm:text-sm">{scripture.description}</p>
            <p className="text-[11px] text-muted">{scripture.edition}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
          <LocalLink className="btn-primary w-full sm:w-auto" href={bookPath(scripture.id)}>Read full book</LocalLink>
          <div className="flex flex-wrap gap-2">
            {scripture.id === "bhagavad-gita" && <LocalLink className="btn-outline flex-1 sm:flex-none" href="/ask">Ask the Gita</LocalLink>}
            {scripture.id === "bhagavad-gita" && (
              <a className="btn-outline flex-1 text-center text-xs sm:flex-none sm:text-sm" target="_blank" rel="noreferrer" href="https://archive.org/details/bhagavadgitawith00londiala">
                1905 Archive edition
              </a>
            )}
            {scripture.archiveUrl && (
              <a className="btn-outline flex-1 text-xs sm:flex-none sm:text-sm" target="_blank" rel="noreferrer" href={scripture.archiveUrl}>
                Internet Archive
              </a>
            )}
            {scripture.sourceUrl && scripture.kind === "ebook" && (
              <a className="btn-outline flex-1 text-xs sm:flex-none sm:text-sm" target="_blank" rel="noreferrer" href={scripture.sourceUrl}>
                Gutenberg source
              </a>
            )}
          </div>
        </div>
        {scripture.coverCredit && <p className="text-[11px] text-muted">{scripture.coverCredit}</p>}
      </header>

      {scripture.id !== "bhagavad-gita" && scripture.kind !== "ebook" && (
        <p className="text-xs leading-relaxed text-muted sm:text-sm">
          Published Dutt edition as digitized by the Itihāsa project. Passage positions follow the corpus. OCR and alignment may vary.
        </p>
      )}
      {chapterId && <p role="status" className="card text-sm">Chapter unavailable. Choose from this edition below.</p>}

      {volumes.length > 1 && (
        <label className="flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted sm:flex-row sm:items-center sm:gap-3 sm:text-sm sm:normal-case sm:tracking-normal sm:text-foreground">
          <span>Volume</span>
          <select
            className="select-control sm:max-w-xs"
            value={group}
            onChange={(event) => setGroup(event.target.value)}
          >
            {volumes.map((volume) => <option key={volume}>{volume}</option>)}
          </select>
        </label>
      )}

      <ul className="grid min-w-0 gap-2.5 sm:grid-cols-2 sm:gap-3">
        {chapters.filter((chapter) => chapter.group === group).map((chapter) => (
          <li key={chapter.id} className="min-w-0">
            <LocalLink className="card-interactive flex min-h-16 min-w-0 items-center justify-between gap-3 p-3.5 sm:p-4" href={chapterPath(scripture.id, chapter.id)}>
              <div className="min-w-0 flex-1">
                <strong className="block truncate text-sm sm:whitespace-normal sm:text-base">
                  {scripture.id === "bhagavad-gita" ? `Chapter ${chapter.id} · ` : ""}{chapter.name}
                </strong>
                <p className="mt-0.5 text-xs text-muted tabular-nums">{chapter.count} passages</p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-saffron">Read →</span>
            </LocalLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
