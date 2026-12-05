"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { ArrowRight, Bookmark, BookMarked, BookOpen, Flame, Headphones, Repeat } from "lucide-react";
import { LocalLink, useLocale } from "@/lib/navigation";
import { db, type Bookmark as BookmarkRow, type ReadingProgress } from "@/lib/db";
import { bookPath, readingPath } from "@/lib/reading-path";
import { localDate } from "@/lib/local-date";
import { listEbooks } from "@/lib/content";
import { DiyaFlameIcon, EmptyStateArt, HeroTempleBackdrop, LotusDivider } from "@/components/sacred-art";
import { VerseCardShare } from "@/components/verse-card-share";

const WelcomeSheet = dynamic(() => import("@/components/welcome-sheet").then((m) => m.WelcomeSheet), { ssr: false });
const DailyRashi = dynamic(() => import("@/components/daily-rashi").then((m) => m.DailyRashi), { ssr: false });

function getSanskritGreeting(hour?: number) {
  if (hour === undefined) return { en: "Namaste", sa: "शुभम् भवतु" };
  if (hour >= 4 && hour < 7) return { en: "Brahma Muhurta", sa: "ब्राह्ममुहूर्ते नमस्ते" };
  if (hour < 12) return { en: "Good morning · Pratah Smaran", sa: "सुप्रभातम्" };
  if (hour < 17) return { en: "Good afternoon", sa: "मध्याह्न वन्दनम्" };
  if (hour < 20) return { en: "Evening Aarti", sa: "सन्ध्या आरती वन्दनम्" };
  return { en: "Peaceful night", sa: "शुभ रात्रिः" };
}

export default function HomePage() {
  const locale = useLocale();
  const [date, setDate] = useState<Date>();
  const [animated, setAnimated] = useState(false);
  const [progress, setProgress] = useState<ReadingProgress>();
  const [count, setCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const ebooks = listEbooks();

  useEffect(() => {
    const now = new Date();
    setDate(now);
    const today = localDate(now);
    const raf = requestAnimationFrame(() => {
      setAnimated(true);
      void db.readingProgress.toArray().then((rows) => setProgress(rows.sort((a, b) => b.updatedAt - a.updatedAt)[0])).catch(console.warn);
      void db.bookmarks.toArray().then((rows) => setBookmarks(rows.sort((a, b) => b.createdAt - a.createdAt).slice(0, 3))).catch(console.warn);
      void db.jaapSessions.toArray().then((rows) => {
        setCount(rows.filter((r) => r.date === today).reduce((sum, row) => sum + row.count, 0));
        const days = new Set(rows.filter((r) => r.count > 0).map((r) => r.date));
        let s = 0;
        const cursor = new Date(now);
        while (days.has(localDate(cursor))) {
          s += 1;
          cursor.setDate(cursor.getDate() - 1);
        }
        setStreak(s);
      }).catch(console.warn);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const greeting = getSanskritGreeting(date?.getHours());
  const resume = progress ? readingPath(progress.scriptureId, progress.chapterNumber, progress.verseNumber) : "/read";
  const heroCtaHref = progress ? resume : readingPath("bhagavad-gita", "2", "47");
  const heroCtaLabel = progress ? "Continue reading" : "Begin today's shloka";
  const readDone = progress && localDate(new Date(progress.updatedAt)) === (date ? localDate(date) : "");
  const jaapPct = Math.min(100, Math.round((count / 108) * 100));
  const practicePct = Math.min(100, Math.round(((readDone ? 50 : 0) + Math.min(50, jaapPct / 2))));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-3.5 py-4 sm:px-6 sm:py-6">
      <WelcomeSheet />
      <section className="relative overflow-hidden rounded-3xl bg-[#3D0909] p-5 text-[#FFF8ED] shadow-xl sm:p-9">
        <picture className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          <source
            type="image/avif"
            srcSet="/images/art/hero-480.avif 480w, /images/art/hero-768.avif 768w, /images/art/hero-1200.avif 1200w"
            sizes="(max-width: 640px) 100vw, 1024px"
          />
          <source
            type="image/webp"
            srcSet="/images/art/hero-480.webp 480w, /images/art/hero-768.webp 768w, /images/art/hero-1200.webp 1200w"
            sizes="(max-width: 640px) 100vw, 1024px"
          />
          <img
            src="/images/art/vishnu-lakshmi-saraswati.jpg"
            alt=""
            width={480}
            height={649}
            fetchPriority="high"
            decoding="sync"
            className="h-full w-full object-cover opacity-35"
          />
        </picture>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: "linear-gradient(135deg, rgba(90, 14, 14, 0.88) 0%, rgba(61, 9, 9, 0.78) 55%, rgba(140, 72, 10, 0.65) 100%)",
          }}
          aria-hidden="true"
        />
        <HeroTempleBackdrop animated={animated} />
        <div className="relative space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs font-medium text-amber-200 ring-1 ring-amber-200/25">
              <DiyaFlameIcon className="h-4 w-4" animated={animated} />
              <span>{greeting.en}</span>
            </span>
            {date && (
              <p className="text-xs text-amber-100/90">
                {new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date)}
              </p>
            )}
          </div>
          <h1 className="max-w-2xl text-2xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            Ancient Wisdom. Eternal Peace.
          </h1>
          <p lang="hi" className="serif-hi text-lg text-amber-200 sm:text-2xl">
            {greeting.sa} · भक्ति से मोक्ष तक
          </p>
          <div className="pt-2">
            <LocalLink
              href={heroCtaHref}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-700 px-5 py-3 text-sm font-semibold text-white shadow-md hover:bg-amber-800 active:scale-[0.99] transition-all sm:w-auto"
            >
              <BookOpen size={17} /> {heroCtaLabel} <ArrowRight size={16} />
            </LocalLink>
          </div>
        </div>
      </section>

      {/* Today's Practice & Streak */}
      <section className={`card flex items-center justify-between gap-4 ${practicePct === 100 ? "border-saffron/60 bg-saffron/5" : ""}`}>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="pill-badge">Today&apos;s Practice</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-saffron">
              <Flame size={14} /> {streak}d streak
            </span>
          </div>
          <h2 className="text-base font-bold sm:text-lg">
            {practicePct === 100 ? "Daily Sadhana Complete" : "Daily Sadhana"}
          </h2>
          <p className="text-xs text-muted">
            {readDone ? "Chapter read" : "Read 1 chapter"} · {Math.min(count, 108)}/108 Jaap
          </p>
        </div>
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
          <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90" aria-hidden="true">
            <circle cx="32" cy="32" r="26" fill="none" stroke="var(--border)" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 26}
              strokeDashoffset={2 * Math.PI * 26 * (1 - practicePct / 100)}
              className="transition-all duration-300"
            />
          </svg>
          <span className="absolute text-xs font-bold tabular-nums">{practicePct}%</span>
        </div>
      </section>

      {/* Today's Shloka + Shareable Card */}
      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <span className="pill-badge">
            <BookOpen size={14} /> Today&apos;s Shloka
          </span>
          <LocalLink href={readingPath("bhagavad-gita", "2", "47")} className="text-xs font-semibold text-saffron hover:underline">
            Read in context →
          </LocalLink>
        </div>
        <div>
          <h2 className="text-lg font-bold">Featured shloka</h2>
          <p className="text-xs text-muted">Bhagavad Gita 2.47</p>
        </div>
        <p lang="sa" className="serif-hi text-base leading-relaxed text-foreground sm:text-lg">
          कर्मण्येवाधिकारस्ते मा फलेषु कदाचन। मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥
        </p>
        <p className="text-sm text-muted">
          You have a right to perform your prescribed duty, but never to the fruits of action.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <LocalLink className="btn-primary min-h-12 px-4 text-xs" href={readingPath("bhagavad-gita", "2", "47")}>
            Open Verse 2.47
          </LocalLink>
          <VerseCardShare
            title="Bhagavad Gita 2.47"
            sanskrit={"कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥"}
            translation="You have a right to perform your prescribed duty, but never to the fruits of action."
          />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <LocalLink className="card-interactive flex flex-col justify-between gap-2" href={resume}>
          <div className="flex items-center justify-between">
            <BookMarked size={18} className="text-saffron" />
            <ArrowRight size={15} className="text-muted" />
          </div>
          <div>
            <h2 className="font-semibold">{progress ? "Continue reading" : "Scripture library"}</h2>
            <p className="text-xs text-muted">
              {progress ? `${progress.scriptureId.replace(/-/g, " ")} · Ch ${progress.chapterNumber}` : "Open Gita, Ramayana & ebooks"}
            </p>
          </div>
        </LocalLink>

        <LocalLink className="card-interactive flex flex-col justify-between gap-2" href="/jaap">
          <div className="flex items-center justify-between">
            <Repeat size={18} className="text-saffron" />
            <ArrowRight size={15} className="text-muted" />
          </div>
          <div>
            <h2 className="font-semibold">Ram Naam Jaap</h2>
            <p className="text-xs text-muted">{count} counts today</p>
          </div>
        </LocalLink>

        <LocalLink className="card-interactive flex flex-col justify-between gap-2" href="/listen">
          <div className="flex items-center justify-between">
            <Headphones size={18} className="text-saffron" />
            <ArrowRight size={15} className="text-muted" />
          </div>
          <div>
            <h2 className="font-semibold">Devotional music</h2>
            <p className="text-xs text-muted">Play audio from your device.</p>
          </div>
        </LocalLink>
      </div>

      <LotusDivider label="Public Domain Library" />

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Full-Chapter Ebooks</h2>
            <p className="text-xs text-muted">Public domain editions · Internet Archive &amp; Project Gutenberg</p>
          </div>
          <LocalLink href="/read" className="text-xs font-semibold text-saffron hover:underline">
            View all →
          </LocalLink>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {ebooks.map((book) => (
            <LocalLink key={book.id} href={bookPath(book.id)} className="card-interactive min-w-0 flex items-center gap-3.5 p-3.5">
              {book.coverImage && (
                <img
                  src={book.coverImage}
                  alt={book.name}
                  width={64}
                  height={96}
                  loading="lazy"
                  className="h-24 w-16 shrink-0 rounded-lg border border-[var(--border)] object-cover shadow-sm"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <span className="block truncate text-[11px] font-semibold uppercase tracking-wider text-saffron">
                  {book.edition}
                </span>
                <h3 className="truncate text-sm font-bold sm:text-base">{book.name}</h3>
                <p className="text-xs text-muted line-clamp-2">{book.description}</p>
                {book.coverCredit && <p className="text-[10px] text-muted">{book.coverCredit}</p>}
              </div>
            </LocalLink>
          ))}
        </div>
      </section>

      <LotusDivider label="Saved" />

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Bookmark size={16} className="text-saffron" /> Bookmarks
          </h2>
          <LocalLink href="/read" className="text-xs font-semibold text-saffron hover:underline">
            Browse →
          </LocalLink>
        </div>
        {bookmarks.length === 0 ? (
          <div className="py-3 text-center space-y-2">
            <EmptyStateArt />
            <p className="text-sm font-medium">No bookmarks yet</p>
            <p className="text-xs text-muted">Tap Bookmark on any verse or passage to keep it here for offline reflection.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {bookmarks.map((b) => (
              <li key={b.id}>
                <LocalLink
                  href={readingPath(b.scriptureId, b.chapterNumber, b.verseNumber)}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm hover:border-saffron/50"
                >
                  <span className="truncate font-medium">{b.label ?? `${b.scriptureId} ${b.chapterNumber}.${b.verseNumber}`}</span>
                  <ArrowRight size={14} className="shrink-0 text-saffron" />
                </LocalLink>
              </li>
            ))}
          </ul>
        )}
      </section>

      <DailyRashi compact />

      <footer className="border-t border-[var(--border)] pt-4 text-center text-xs text-muted">
        A spiritual initiative by Team Flocks · Covers: Internet Archive (Public Domain) · Hero art: British Museum / Wikimedia Commons (CC0)
      </footer>
    </div>
  );
}
