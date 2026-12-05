"use client";

import { useEffect, useState } from "react";
import { LocalLink } from "@/lib/navigation";
import type { ChapterEntry } from "@/lib/data";
import type { AppLanguage, ScriptureMeta, Verse } from "@/lib/content";
import { usePreferencesStore } from "@/lib/stores";

export function ChapterText({ entry, verses, scripture }: {
  entry: ChapterEntry;
  verses: Verse[];
  scripture: ScriptureMeta;
}) {
  const prefs = usePreferencesStore((state) => state.prefs);
  const language = (prefs?.translationLanguage ?? "en") as AppLanguage;
  const effectiveLanguage = verses.some((verse) => verse.translation?.[language]) ? language : "en";
  const hasTranslation = verses.some((verse) => verse.translation?.[effectiveLanguage]);
  const unit = scripture.id === "bhagavad-gita" ? "verses" : "passages";
  const ending = `chapter-end-${scripture.id}-${entry.id}`;
  return <section className="card space-y-4" aria-label={entry.name}>
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div>
        <h2 className="text-xl font-bold">{entry.name}</h2>
        <p className="mt-1 text-sm text-muted">Full chapter · {verses.length} {unit}</p>
      </div>
      <a href={`#${ending}`} className="inline-flex min-h-11 items-center text-sm underline">Jump to chapter end</a>
    </div>
    {hasTranslation && effectiveLanguage !== language && <p className="text-sm text-muted">This chapter includes the English translation.</p>}
    <div className="space-y-3" style={{ fontSize: prefs?.fontSize, lineHeight: prefs?.lineSpacing }}>
      {verses.map((verse) => <div key={verse.verseNumber} data-passage={verse.verseNumber}>
        {verse.sanskrit && <p lang="sa" className="serif-hi whitespace-pre-line">
          {verse.sanskrit.replace(/\n[\t ]*\n+/g, "\n")}
        </p>}
        {verse.translation?.[effectiveLanguage] && <p lang={effectiveLanguage} className="mt-1">{verse.translation[effectiveLanguage]}</p>}
      </div>)}
    </div>
    <p id={ending} tabIndex={-1} className="scroll-mt-28 scroll-mb-28 border-t border-current/20 pt-3 text-sm text-muted">
      End of chapter · {verses.length} {unit}
    </p>
  </section>;
}

export async function fetchChapter(scripture: string, entry: ChapterEntry, signal: AbortSignal) {
  const url = `/content/${scripture}/${entry.id}.json`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Chapter unavailable");
  const data = await response.blob();
  const { verses } = JSON.parse(await data.text()) as { verses: Verse[] };
  return { url, verses, bytes: data.size };
}

export function BookReader({ scripture, chapters }: { scripture: ScriptureMeta; chapters: ChapterEntry[] }) {
  const [loaded, setLoaded] = useState<Verse[][]>([]);
  const [requested, setRequested] = useState({ index: 0 });
  const [failed, setFailed] = useState(-1);
  const index = loaded.length;
  const entry = chapters[index];

  useEffect(() => {
    if (!entry || requested.index !== index) return;
    const controller = new AbortController();
    void fetchChapter(scripture.id, entry, controller.signal).then(({ verses }) => {
      if (!controller.signal.aborted) setLoaded((current) => [...current, verses]);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(index);
    });
    return () => controller.abort();
  }, [entry, index, requested, scripture.id]);

  return <article className="mx-auto max-w-3xl space-y-5 p-4">
    <LocalLink href={`/read/${scripture.id}`} className="inline-flex min-h-11 items-center underline">Table of contents</LocalLink>
    <h1 className="text-3xl font-bold">{scripture.name}</h1>
    <p>{scripture.edition}</p>
    {loaded.map((verses, position) =>
      <ChapterText key={chapters[position].id} scripture={scripture} entry={chapters[position]} verses={verses} />)}
    {entry && <div>
      {failed === index && <p role="status">Chapter unavailable. Reconnect to continue or open a downloaded chapter.</p>}
      {requested.index === index && failed !== index
        ? <p role="status">Loading chapter {index + 1}…</p>
        : <button className="btn-primary" onClick={() => {
          setFailed(-1);
          setRequested({ index });
        }}>{failed === index ? "Retry chapter" : "Load next chapter"}</button>}
      <p className="mt-2 text-sm text-muted">{index} of {chapters.length} chapters open</p>
    </div>}
    {!entry && <p>End of {scripture.name}.</p>}
  </article>;
}
