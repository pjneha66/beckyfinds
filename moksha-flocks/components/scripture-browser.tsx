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
    const tabStyle = "inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2";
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
        <nav aria-label="Reader view" className="mx-auto flex max-w-3xl gap-2 px-4 pt-4">
          <LocalLink
            href={chapterHref}
            aria-current={fullChapter ? "page" : undefined}
            className={`${tabStyle} text-sm font-medium ${fullChapter ? "bg-maroon text-white shadow-sm" : "btn-outline"}`}
          >
            Full chapter
          </LocalLink>
          <LocalLink
            href={verseHref}
            aria-current={!fullChapter ? "page" : undefined}
            className={`${tabStyle} text-sm font-medium ${!fullChapter ? "bg-maroon text-white shadow-sm" : "btn-outline"}`}
          >
            Single verse
          </LocalLink>
        </nav>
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
            className="mx-auto max-w-3xl space-y-4 p-4"
            onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
            onTouchEnd={(e) => {
              if (touchX.current === null) return;
              const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
              touchX.current = null;
              if (dx < -60 && next) router.push(`/${locale}${chapterPath(scripture.id, next.id)}`);
              if (dx > 60 && previous) router.push(`/${locale}${chapterPath(scripture.id, previous.id)}`);
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <LocalLink href={`/read/${scripture.id}`} className="inline-flex min-h-12 items-center text-sm font-medium text-saffron hover:underline">
                ← Table of contents
              </LocalLink>
              <ReaderControlsSheet />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{scripture.name}</h1>
            <ChapterText entry={entry} verses={chapter.verses} scripture={scripture} />
            <a href={entry.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-saffron">
              Source edition
            </a>
          </article>
        )}
        <div className="mx-auto max-w-3xl space-y-4 p-4">
          {next && (
            <div className="card flex flex-wrap items-center justify-between gap-3 border-saffron/30 bg-saffron/5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-saffron">Chapter Complete</p>
                <p className="text-sm font-medium">Continue to {next.name}</p>
              </div>
              <LocalLink className="btn-primary" href={chapterPath(scripture.id, next.id)}>
                Continue to next chapter →
              </LocalLink>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            {previous && <LocalLink className="btn-outline" href={chapterPath(scripture.id, previous.id)}>Previous chapter</LocalLink>}
            {next && <LocalLink className="btn-outline" href={chapterPath(scripture.id, next.id)}>Next chapter</LocalLink>}
            {loaded && typeof caches !== "undefined" && (
            <button
              className="btn-outline"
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
          {saved === "unavailable" && <p role="status">Unable to download this chapter.</p>}
          </div>
        </div>
      </>
    );
  }

  const volumes = [...new Set(chapters.map((chapter) => chapter.group))];

  return (
    <section className="mx-auto max-w-4xl space-y-6 p-4 sm:py-6">
      <LocalLink href="/read" className="inline-flex min-h-11 items-center text-sm font-medium text-saffron hover:underline">
        ← Scripture library
      </LocalLink>

      <header className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="pill-badge">{scripture.kind === "ebook" ? "Public Domain Ebook" : "Sacred Scripture"}</span>
          <span className="text-xs text-muted">{chapters.length} chapters</span>
        </div>
        <div className="flex items-start gap-4">
          {scripture.coverImage && (
            <img
              src={scripture.coverImage}
              alt={scripture.name}
              width={72}
              height={108}
              className="h-28 w-20 shrink-0 rounded-xl border border-[var(--border)] object-cover shadow-md"
            />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{scripture.name}</h1>
            {scripture.nameNative && <p lang="sa" className="serif-hi mt-1 text-lg text-saffron sm:text-xl">{scripture.nameNative}</p>}
            <p className="mt-2 text-sm text-muted">{scripture.description}</p>
            <p className="mt-1 text-xs text-muted">{scripture.edition} · {chapters.length} chapters</p>
            {scripture.coverCredit && <p className="mt-1 text-[11px] text-muted">{scripture.coverCredit}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-1">
          <LocalLink className="btn-primary" href={bookPath(scripture.id)}>Read full book</LocalLink>
          {scripture.id === "bhagavad-gita" && <LocalLink className="btn-outline" href="/ask">Ask the Gita</LocalLink>}
          {scripture.id === "bhagavad-gita" && (
            <a className="btn-outline" target="_blank" rel="noreferrer" href="https://archive.org/details/bhagavadgitawith00londiala">
              1905 English edition on Internet Archive
            </a>
          )}
          {scripture.archiveUrl && (
            <a className="btn-outline" target="_blank" rel="noreferrer" href={scripture.archiveUrl}>
              Internet Archive edition
            </a>
          )}
          {scripture.sourceUrl && scripture.kind === "ebook" && (
            <a className="btn-outline" target="_blank" rel="noreferrer" href={scripture.sourceUrl}>
              Project Gutenberg source
            </a>
          )}
        </div>
      </header>

      {scripture.id !== "bhagavad-gita" && scripture.kind !== "ebook" && (
        <p className="text-sm text-muted">
          Published Dutt edition as digitized by the Itihāsa project. Passage positions follow the corpus. OCR and alignment may vary.
        </p>
      )}
      {chapterId && <p role="status" className="card text-sm">Chapter unavailable. Choose from this edition below.</p>}

      {volumes.length > 1 && (
        <label className="flex items-center gap-3 text-sm font-medium">
          <span>Volume</span>
          <select
            className="min-h-11 rounded-xl border border-[var(--border)] bg-transparent px-3"
            value={group}
            onChange={(event) => setGroup(event.target.value)}
          >
            {volumes.map((volume) => <option key={volume}>{volume}</option>)}
          </select>
        </label>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {chapters.filter((chapter) => chapter.group === group).map((chapter) => (
          <li key={chapter.id}>
            <LocalLink className="card-interactive flex items-center justify-between gap-3" href={chapterPath(scripture.id, chapter.id)}>
              <div>
                <strong className="block text-base">
                  {scripture.id === "bhagavad-gita" ? `Chapter ${chapter.id} · ` : ""}{chapter.name}
                </strong>
                <p className="mt-0.5 text-xs text-muted">{chapter.count} passages</p>
              </div>
              <span className="text-xs font-semibold text-saffron">Read →</span>
            </LocalLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
