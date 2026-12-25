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
    <div className="mx-auto max-w-5xl space-y-5 px-3 py-3.5 sm:space-y-6 sm:px-6 sm:py-6">
      <WelcomeSheet />
      <section className="relative overflow-hidden rounded-3xl bg-[#3D0909] p-4 text-[#FFF8ED] shadow-xl sm:p-9">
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
        <div className="relative space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-[11px] font-medium text-amber-200 ring-1 ring-amber-200/25 sm:px-3 sm:text-xs">
              <DiyaFlameIcon className="h-4 w-4 shrink-0" animated={animated} />
              <span className="truncate">{greeting.en}</span>
            </span>
            {date && (
              <p className="whitespace-nowrap text-[11px] text-amber-100/90 sm:text-xs">
                {new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(date)}
              </p>
            )}
          </div>
          <h1 className="max-w-2xl text-[1.65rem] font-bold leading-[1.15] tracking-tight sm:text-4xl lg:text-5xl">
            Ancient Wisdom. Eternal Peace.
          </h1>
          <p lang="hi" className="serif-hi text-base text-amber-200 sm:text-2xl">
            {greeting.sa} · भक्ति से मोक्ष तक
          </p>
          <div className="pt-1.5">
            <LocalLink
              href={heroCtaHref}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-700 px-5 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-amber-800 active:scale-[0.99] sm:w-auto"
            >
              <BookOpen size={17} /> {heroCtaLabel} <ArrowRight size={16} />
            </LocalLink>
          </div>
        </div>
      </section>

      {/* Compact Mobile-First Quick Actions */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3.5" role="region" aria-label="Quick actions">
        <LocalLink
          className="card-interactive flex flex-col items-center gap-1.5 p-3 text-center sm:flex-row sm:items-center sm:justify-between sm:p-4 sm:text-left"
          href={resume}
        >
          <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-saffron/15 text-saffron">
              <BookMarked size={18} />
            </span>
            <div className="min-w-0">
              <h2 className="text-xs font-semibold leading-tight sm:text-sm">
                {progress ? "Continue" : "Library"}
              </h2>
              <p className="text-[11px] leading-tight text-muted">
                {progress ? `Ch ${progress.chapterNumber}` : "9 editions"}
              </p>
            </div>
          </div>
          <ArrowRight size={15} className="hidden shrink-0 text-muted sm:block" />
        </LocalLink>

        <LocalLink
          className="card-interactive flex flex-col items-center gap-1.5 p-3 text-center sm:flex-row sm:items-center sm:justify-between sm:p-4 sm:text-left"
          href="/jaap"
        >
          <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-saffron/15 text-saffron">
              <Repeat size={18} />
            </span>
            <div className="min-w-0">
              <h2 className="text-xs font-semibold leading-tight sm:text-sm">Jaap</h2>
              <p className="text-[11px] leading-tight text-muted tabular-nums">{count} today</p>
            </div>
          </div>
          <ArrowRight size={15} className="hidden shrink-0 text-muted sm:block" />
        </LocalLink>

        <LocalLink
          className="card-interactive flex flex-col items-center gap-1.5 p-3 text-center sm:flex-row sm:items-center sm:justify-between sm:p-4 sm:text-left"
          href="/listen"
        >
          <div className="flex flex-col items-center gap-1.5 sm:flex-row sm:gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-saffron/15 text-saffron">
              <Headphones size={18} />
            </span>
            <div className="min-w-0">
              <h2 className="text-xs font-semibold leading-tight sm:text-sm">Listen</h2>
              <p className="text-[11px] leading-tight text-muted">Offline audio</p>
            </div>
          </div>
          <ArrowRight size={15} className="hidden shrink-0 text-muted sm:block" />
        </LocalLink>
      </div>

      {/* Today's Practice & Streak */}
      <section className={`card flex items-center justify-between gap-3 ${practicePct === 100 ? "border-saffron/60 bg-saffron/5" : ""}`}>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pill-badge">Today&apos;s Practice</span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-saffron/10 px-2 py-0.5 text-[11px] font-semibold text-saffron">
              <Flame size={12} /> {streak}d streak
            </span>
          </div>
          <h2 className="text-base font-bold leading-snug sm:text-lg">
            {practicePct === 100 ? "Daily Sadhana Complete" : "Daily Sadhana"}
          </h2>
          <p className="text-xs text-muted">
            {readDone ? "Chapter read" : "Read 1 chapter"} · {Math.min(count, 108)}/108 Jaap
          </p>
        </div>
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center sm:h-16 sm:w-16">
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
        <div className="flex items-center justify-between gap-2">
          <span className="pill-badge">
            <BookOpen size={13} /> Today&apos;s Shloka
          </span>
          <LocalLink href={readingPath("bhagavad-gita", "2", "47")} className="whitespace-nowrap text-xs font-semibold text-saffron hover:underline">
            In context →
          </LocalLink>
        </div>
        <div>
          <h2 className="text-base font-bold sm:text-lg">Bhagavad Gita 2.47</h2>
        </div>
        <p lang="sa" className="serif-hi border-l-2 border-saffron/60 pl-3 text-[1.02rem] leading-relaxed text-foreground sm:pl-4 sm:text-lg">
          कर्मण्येवाधिकारस्ते मा फलेषु कदाचन। मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥
        </p>
        <p className="text-sm leading-relaxed text-muted">
          You have a right to perform your prescribed duty, but never to the fruits of action.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <LocalLink className="btn-primary flex-1 whitespace-nowrap px-4 text-xs sm:flex-none" href={readingPath("bhagavad-gita", "2", "47")}>
            Open Verse 2.47
          </LocalLink>
          <div className="flex-1 sm:flex-none [&_button]:w-full [&_button]:whitespace-nowrap">
            <VerseCardShare
              title="Bhagavad Gita 2.47"
              sanskrit={"कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।\nमा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि॥"}
              translation="You have a right to perform your prescribed duty, but never to the fruits of action."
            />
          </div>
        </div>
      </section>

      <LotusDivider label="Public Domain Library" />

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight sm:text-xl">Full-Chapter Ebooks</h2>
            <p className="text-xs text-muted">Swipe on mobile · Project Gutenberg &amp; Archive</p>
          </div>
          <LocalLink href="/read" className="shrink-0 whitespace-nowrap text-xs font-semibold text-saffron hover:underline">
            View all →
          </LocalLink>
        </div>
        <div className="no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1.5 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0">
          {ebooks.map((book) => (
            <LocalLink
              key={book.id}
              href={bookPath(book.id)}
              className="card-interactive flex w-[148px] shrink-0 snap-start flex-col gap-2.5 p-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-3.5 sm:p-3.5"
            >
              {book.coverImage && (
                <img
                  src={book.coverImage}
                  alt={book.name}
                  width={128}
                  height={192}
                  loading="lazy"
                  className="aspect-[2/3] w-full shrink-0 rounded-xl border border-[var(--border)] object-cover shadow-sm sm:h-24 sm:w-16"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-saffron">
                  {book.language ?? "English"} · Ebook
                </span>
                <h3 className="line-clamp-2 text-xs font-bold leading-snug sm:truncate sm:text-base">{book.shortName}</h3>
                <p className="hidden text-xs text-muted sm:line-clamp-2">{book.description}</p>
              </div>
            </LocalLink>
          ))}
        </div>
      </section>

      <LotusDivider label="Saved" />

      <section className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Bookmark size={16} className="text-saffron" /> Bookmarks
          </h2>
          <LocalLink href="/read" className="text-xs font-semibold text-saffron hover:underline">
            Browse →
          </LocalLink>
        </div>
        {bookmarks.length === 0 ? (
          <div className="flex items-center gap-3 py-1 sm:flex-col sm:py-3 sm:text-center">
            <div className="hidden sm:block">
              <EmptyStateArt />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-medium">No bookmarks yet</p>
              <p className="text-xs text-muted">Tap Bookmark on any verse to keep it offline.</p>
            </div>
            <LocalLink href="/read" className="btn-outline shrink-0 px-3 text-xs sm:mt-1">
              Open Reader
            </LocalLink>
          </div>
        ) : (
          <ul className="space-y-2">
            {bookmarks.map((b) => (
              <li key={b.id}>
                <LocalLink
                  href={readingPath(b.scriptureId, b.chapterNumber, b.verseNumber)}
                  className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm transition-colors hover:border-saffron/50"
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

      <footer className="border-t border-[var(--border)] pt-4 text-center text-[11px] leading-relaxed text-muted sm:text-xs">
        A spiritual initiative by Team Flocks · Covers: Team Flocks · Hero art: British Museum / Wikimedia Commons (CC0)
      </footer>
    </div>
  );
}
