"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, ChevronDown, ExternalLink } from "lucide-react";
import { LocalLink } from "@/lib/navigation";
import type { ChapterEntry } from "@/lib/data";
import type { AppLanguage, ScriptureMeta, Verse } from "@/lib/content";
import { usePreferencesStore } from "@/lib/stores";
import { ReaderControlsSheet } from "./reader-controls-sheet";
import { LotusDivider } from "./sacred-art";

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
  const isEbook = scripture.kind === "ebook";

  return (
    <section className="card space-y-5 px-3.5 py-5 sm:p-8" aria-label={entry.name}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-[var(--border)] pb-3.5">
        <div>
          <p className="label-small">{entry.group}</p>
          <h2 className="mt-0.5 text-xl font-bold tracking-tight sm:text-2xl">{entry.name}</h2>
          <p className="mt-0.5 text-xs text-muted sm:text-sm">Full chapter · {verses.length} {unit}</p>
        </div>
        <a href={`#${ending}`} className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-saffron hover:underline sm:text-sm">
          Jump to chapter end <ChevronDown size={15} />
        </a>
      </div>

      {hasTranslation && effectiveLanguage !== language && (
        <p className="rounded-xl bg-saffron/10 px-3 py-2 text-xs text-muted">
          This chapter includes the English translation.
        </p>
      )}

      <div
        className={isEbook ? "ebook-prose space-y-5" : "space-y-5"}
        style={{ fontSize: prefs?.fontSize ?? 18, lineHeight: prefs?.lineSpacing ?? 1.75 }}
      >
        {verses.map((verse) => (
          <div
            key={verse.verseNumber}
            data-passage={verse.verseNumber}
            className={isEbook ? "leading-relaxed" : "rounded-xl border border-transparent p-2 transition-colors hover:border-[var(--border)] hover:bg-saffron/[0.03]"}
          >
            {verse.isIntro && (
              <span className="mb-1.5 inline-block rounded-full border border-[var(--border)] bg-saffron/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-saffron">
                Introduction
              </span>
            )}
            {verse.sanskrit && (
              <p lang="sa" className="serif-hi whitespace-pre-line text-lg leading-loose">
                {verse.sanskrit.replace(/\n[\t ]*\n+/g, "\n")}
              </p>
            )}
            {verse.translation?.[effectiveLanguage] && (
              <p
                lang={effectiveLanguage}
                className={`${verse.sanskrit ? "mt-2 text-muted" : ""} whitespace-pre-line ${verse.commentary ? "font-semibold text-foreground" : ""}`}
              >
                {verse.translation[effectiveLanguage]}
              </p>
            )}
            {verse.commentary && (
              <div className="mt-3 border-l-2 border-saffron/40 pl-4 text-sm leading-relaxed text-muted whitespace-pre-line">
                {verse.commentary}
              </div>
            )}
          </div>
        ))}
      </div>

      <p
        id={ending}
        tabIndex={-1}
        className="scroll-mt-28 scroll-mb-28 border-t border-[var(--border)] pt-4 text-sm text-muted"
      >
        End of chapter · {verses.length} {unit}
      </p>
    </section>
  );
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
  const progressPct = chapters.length ? Math.round((index / chapters.length) * 100) : 0;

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

  return (
    <article className="mx-auto max-w-3xl space-y-5 px-3 py-3 sm:space-y-6 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <LocalLink href={`/read/${scripture.id}`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-saffron hover:underline">
          <ArrowLeft size={16} /> Table of contents
        </LocalLink>
        {scripture.archiveUrl && (
          <a
            href={scripture.archiveUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-muted hover:text-saffron"
          >
            Internet Archive <ExternalLink size={13} />
          </a>
        )}
      </div>

      <header className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="pill-badge">
            <BookOpen size={14} /> {scripture.kind === "ebook" ? "Full Ebook" : "Full Scripture"}
          </span>
          <span className="text-xs text-muted">{index} of {chapters.length} chapters open ({progressPct}%)</span>
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{scripture.name}</h1>
          {scripture.nameNative && <p lang="sa" className="serif-hi mt-1 text-lg text-saffron">{scripture.nameNative}</p>}
          <p className="mt-1 text-sm text-muted">{scripture.edition}</p>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand dark:bg-white/10">
          <div className="h-full rounded-full bg-saffron transition-all duration-300" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
          <span className="text-xs text-muted">{scripture.coverCredit ?? scripture.attribution}</span>
          <ReaderControlsSheet />
        </div>
      </header>

      <LotusDivider />

      {loaded.map((verses, position) => (
        <ChapterText key={chapters[position].id} scripture={scripture} entry={chapters[position]} verses={verses} />
      ))}

      {entry && (
        <div className="card flex flex-col items-start gap-3">
          {failed === index && (
            <p role="status" className="text-sm text-red-600 dark:text-red-400">
              Chapter unavailable. Reconnect to continue or open a downloaded chapter.
            </p>
          )}
          {requested.index === index && failed !== index ? (
            <div role="status" className="w-full space-y-2">
              <p className="text-sm text-muted">Loading chapter {index + 1}…</p>
              <div className="h-4 w-3/4 animate-pulse rounded bg-sand dark:bg-white/10" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-sand dark:bg-white/10" />
            </div>
          ) : (
            <button
              className="btn-primary"
              onClick={() => {
                setFailed(-1);
                setRequested({ index });
              }}
            >
              {failed === index ? "Retry chapter" : "Load next chapter"}
            </button>
          )}
          <p className="text-sm text-muted">{index} of {chapters.length} chapters open</p>
        </div>
      )}

      {!entry && (
        <div className="card text-center">
          <p className="font-semibold">End of {scripture.name}.</p>
          <p className="mt-1 text-xs text-muted">All {chapters.length} chapters completed.</p>
        </div>
      )}
    </article>
  );
}
