"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LocalLink } from "@/lib/navigation";
import { type ChapterEntry } from "@/lib/data";
import { bookPath, chapterPath, readingPath } from "@/lib/reading-path";
import type { ScriptureMeta, Verse } from "@/lib/content";
import { Reader } from "./reader";
import { BookReader, ChapterText, fetchChapter } from "./book-reader";

export function ScriptureBrowser({ scripture, chapters }: { scripture: ScriptureMeta; chapters: ChapterEntry[] }) {
  const params = useSearchParams();
  const chapterId = params.get("chapter");
  const entry = chapters.find(({ id }) => id === chapterId);
  const requestedVerse = params.get("verse");
  const [group, setGroup] = useState(chapters[0].group);
  const [loaded, setLoaded] = useState<{ url: string; verses: Verse[]; bytes: number }>();
  const [failed, setFailed] = useState("");
  const [saved, setSaved] = useState("");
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
    if (!chapter) return <div className="mx-auto min-h-[38rem] max-w-3xl p-4" role="status">
      {failed === url ? "Chapter unavailable. Reconnect or open a downloaded chapter." : "Opening chapter…"}
    </div>;
    if (!fullChapter && !chapter.verses.some(({ verseNumber }) => String(verseNumber) === verse)) {
      return <div className="mx-auto max-w-3xl space-y-3 p-4">
        <p role="status">This passage is unavailable in this edition.</p>
        <LocalLink className="btn-outline" href={chapterPath(scripture.id, entry.id)}>Open chapter</LocalLink>
      </div>;
    }
    return <>
      <nav aria-label="Reader view" className="mx-auto flex max-w-3xl gap-2 px-4 pt-4">
        <LocalLink href={chapterHref} aria-current={fullChapter ? "page" : undefined}
          className={`${tabStyle} ${fullChapter ? "bg-maroon text-white" : "border border-current/20"}`}>
          Full chapter
        </LocalLink>
        <LocalLink href={verseHref} aria-current={!fullChapter ? "page" : undefined}
          className={`${tabStyle} ${!fullChapter ? "bg-maroon text-white" : "border border-current/20"}`}>
          Single verse
        </LocalLink>
      </nav>
      {!fullChapter
        ? <Reader key={`${entry.id}/${verse}`} scriptureId={scripture.id} chapterNumber={entry.id} verseNumber={verse} scripture={scripture} chapter={chapter} />
        : <article className="mx-auto max-w-3xl space-y-4 p-4">
          <LocalLink href={`/read/${scripture.id}`} className="inline-flex min-h-11 items-center underline">Table of contents</LocalLink>
          <h1 className="text-2xl font-bold">{scripture.name}</h1>
          <ChapterText entry={entry} verses={chapter.verses} scripture={scripture} />
          <a href={entry.sourceUrl} className="inline-flex min-h-11 items-center underline">Source edition</a>
        </article>}
      <div className="mx-auto flex max-w-3xl flex-wrap gap-3 p-4">
        {previous && <LocalLink className="btn-outline" href={chapterPath(scripture.id, previous.id)}>Previous chapter</LocalLink>}
        {next && <LocalLink className="btn-outline" href={chapterPath(scripture.id, next.id)}>Next chapter</LocalLink>}
        {loaded && typeof caches !== "undefined" && <button className="btn-outline" onClick={async () => {
          try {
            const cache = await caches.open("moksha-chapters-v1");
            await cache.add(url);
            setSaved(url);
          } catch { setSaved("unavailable"); }
        }}>{saved === url ? "Chapter downloaded" : `Download chapter (${Math.ceil(loaded.bytes / 1024)} KB)`}</button>}
        {saved === "unavailable" && <p role="status">Unable to download this chapter.</p>}
      </div>
    </>;
  }

  return <section className="mx-auto max-w-3xl space-y-4 p-4">
    <LocalLink href="/read" className="inline-flex min-h-11 items-center underline">Scripture library</LocalLink>
    <h1 className="text-3xl font-bold">{scripture.name}</h1>
    <p lang="sa" className="serif-hi text-xl">{scripture.nameNative}</p>
    <p>{scripture.edition} · {chapters.length} chapters</p>
    <div className="flex flex-wrap gap-3">
      <LocalLink className="btn-primary" href={bookPath(scripture.id)}>Read full book</LocalLink>
      {scripture.id === "bhagavad-gita" && <LocalLink className="btn-outline" href="/ask">Ask the Gita</LocalLink>}
      {scripture.id === "bhagavad-gita" && <a className="btn-outline" href="https://archive.org/details/bhagavadgitawith00londiala">1905 English edition on Internet Archive</a>}
    </div>
    {scripture.id !== "bhagavad-gita" && <p className="text-sm text-muted">Published Dutt edition as digitized by the Itihāsa project. Passage positions follow the corpus. OCR and alignment may vary.</p>}
    {chapterId && <p role="status">Chapter unavailable. Choose from this edition below.</p>}
    <label className="block">Volume
      <select className="ml-2 min-h-11 bg-transparent" value={group} onChange={(event) => setGroup(event.target.value)}>
        {[...new Set(chapters.map((chapter) => chapter.group))].map((volume) => <option key={volume}>{volume}</option>)}
      </select>
    </label>
    <ul className="grid gap-2 sm:grid-cols-2">{chapters.filter((chapter) => chapter.group === group).map((chapter) => <li key={chapter.id}>
      <LocalLink className="card block" href={chapterPath(scripture.id, chapter.id)}>
        <strong>{scripture.id === "bhagavad-gita" ? `Chapter ${chapter.id} · ` : ""}{chapter.name}</strong>
        <p className="text-sm text-muted">{chapter.count} passages</p>
      </LocalLink>
    </li>)}</ul>
  </section>;
}
