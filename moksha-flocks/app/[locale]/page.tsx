"use client";

import { useEffect, useState } from "react";
import { BookOpen, Headphones, Repeat } from "lucide-react";
import { LocalLink, useLocale } from "@/lib/navigation";
import { db, type ReadingProgress } from "@/lib/db";
import { readingPath } from "@/lib/reading-path";
import { localDate } from "@/lib/local-date";

export default function HomePage() {
  const locale = useLocale();
  const [date, setDate] = useState<Date>();
  const [progress, setProgress] = useState<ReadingProgress>();
  const [count, setCount] = useState<number>();
  useEffect(() => {
    const now = new Date();
    setDate(now);
    void db.readingProgress.toArray().then((rows) => setProgress(rows.sort((a, b) => b.updatedAt - a.updatedAt)[0])).catch(console.warn);
    void db.jaapSessions.where("date").equals(localDate(now)).toArray()
      .then((rows) => setCount(rows.reduce((sum, row) => sum + row.count, 0))).catch(console.warn);
  }, []);

  const hour = date?.getHours();
  const greeting = hour === undefined ? "Namaste" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const resume = progress ? readingPath(progress.scriptureId, progress.chapterNumber, progress.verseNumber) : "/read";
  return <div className="mx-auto max-w-5xl space-y-5 p-4">
    <section className="rounded-3xl bg-maroon p-6 text-[#fff8ed] sm:p-10">
      <p className="text-sm">{greeting}</p>
      <h1 className="mt-2 text-3xl font-bold sm:text-5xl">Ancient Wisdom. Eternal Peace.</h1>
      <p lang="hi" className="serif-hi mt-3 text-xl">भक्ति से मोक्ष तक</p>
      {date && <p className="mt-4 text-sm">{new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(date)}</p>}
    </section>
    <div className="grid gap-4 sm:grid-cols-2">
      <LocalLink className="card block space-y-2" href={readingPath("bhagavad-gita", "2", "47")}>
        <BookOpen size={22} /><h2 className="font-semibold">Featured shloka</h2><p>Bhagavad Gita 2.47</p>
      </LocalLink>
      <LocalLink className="card block space-y-2" href={resume}>
        <BookOpen size={22} /><h2 className="font-semibold">{progress ? "Continue reading" : "Scripture library"}</h2>
      </LocalLink>
      <LocalLink className="card block space-y-2" href="/jaap">
        <Repeat size={22} /><h2 className="font-semibold">Ram Naam Jaap</h2>{count !== undefined && <p>{count} counts today</p>}
      </LocalLink>
      <LocalLink className="card block space-y-2" href="/listen">
        <Headphones size={22} /><h2 className="font-semibold">Devotional music</h2><p>Play audio from your device.</p>
      </LocalLink>
    </div>
    <p className="text-sm text-muted">A spiritual initiative by Team Flocks</p>
  </div>;
}
