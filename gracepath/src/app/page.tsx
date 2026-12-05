"use client";

import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  HeartHandshake,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useGraceStore } from "@/stores/useGraceStore";
import { BIBLE_BOOKS } from "@/data/bible";
import { DAILY_DEVOTIONALS } from "@/data/devotionals";
import { PRAYERS } from "@/data/prayers";
import { speakText } from "@/lib/tts";

const WelcomeSheet = dynamic(() => import("@/components/WelcomeSheet"), {
  ssr: false,
});

const VERSES_OF_THE_DAY = [
  {
    reference: "John 3:16",
    edition: "WEB",
    text: "For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.",
    href: "/bible?book=john&chapter=3&edition=WEB",
  },
  {
    reference: "Psalm 23:1",
    edition: "WEB",
    text: "Yahweh is my shepherd: I shall lack nothing.",
    href: "/bible?book=psalms&chapter=23&edition=WEB",
  },
  {
    reference: "Philippians 4:6–7",
    edition: "WEB",
    text: "In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God.",
    href: "/bible?book=philippians&chapter=4&edition=WEB",
  },
];

export default function HomePage() {
  const onboardingDone = useGraceStore((s) => s.onboardingDone);
  const tradition = useGraceStore((s) => s.tradition);
  const edition = useGraceStore((s) => s.edition);
  const lastBookId = useGraceStore((s) => s.lastBookId);
  const lastChapter = useGraceStore((s) => s.lastChapter);
  const chaptersRead = useGraceStore((s) => s.chaptersRead);
  const bookmarks = useGraceStore((s) => s.bookmarks);
  const setAudio = useGraceStore((s) => s.setAudio);

  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    if (onboardingDone) return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(() => setShowWelcome(true), { timeout: 1200 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setShowWelcome(true), 600);
    return () => window.clearTimeout(timer);
  }, [onboardingDone]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  }, []);

  const dayIndex = new Date().getDate() % VERSES_OF_THE_DAY.length;
  const votd = VERSES_OF_THE_DAY[dayIndex];
  const devotional = DAILY_DEVOTIONALS[dayIndex % DAILY_DEVOTIONALS.length];
  const dailyPrayer =
    new Date().getHours() < 16
      ? PRAYERS.find((p) => p.id === "morning-offering")
      : PRAYERS.find((p) => p.id === "evening-peace");

  const lastBook = BIBLE_BOOKS.find((b) => b.id === lastBookId) || BIBLE_BOOKS[1];

  const handleListenVerse = () => {
    setAudio({ title: votd.reference, subtitle: votd.edition, isPlaying: true });
    speakText(`${votd.reference}. ${votd.text}`, {
      onEnd: () => setAudio({ isPlaying: false }),
    });
  };

  return (
    <div className="space-y-6">
      {showWelcome && !onboardingDone && <WelcomeSheet />}

      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold">
            {greeting}, Grace &amp; Peace
          </h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
            {tradition} • {edition} Edition
          </p>
        </div>
        <div className="text-xs px-3 py-1.5 rounded-full border" style={{ borderColor: "var(--gp-border)" }}>
          {chaptersRead.length} chapters read • {bookmarks.length} bookmarks
        </div>
      </div>

      {/* Sacred Hero + Verse of the Day + Primary CTA */}
      <section
        aria-label="Verse of the day"
        className="relative overflow-hidden rounded-3xl border p-5 sm:p-7 space-y-4 shadow-sm"
        style={{
          borderColor: "var(--gp-gold)",
          background:
            "linear-gradient(145deg, #1E2E42 0%, #243B53 55%, #3B282C 100%)",
          color: "#FFF9F0",
        }}
      >
        {/* Subtle Sacred Cathedral Sunbeam & Cross Artwork */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 240"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <radialGradient id="gp-sunbeam" cx="75%" cy="20%" r="70%">
              <stop offset="0%" stopColor="#F4D58D" stopOpacity="0.9" />
              <stop offset="55%" stopColor="#D4B475" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#1E2E42" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="400" height="240" fill="url(#gp-sunbeam)" />
          <path
            d="M285 0 L325 0 L215 240 L155 240 Z"
            fill="#F4D58D"
            fillOpacity="0.16"
          />
          <path
            d="M340 0 L370 0 L285 240 L240 240 Z"
            fill="#F4D58D"
            fillOpacity="0.1"
          />
          <path
            d="M312 36 V132 M282 68 H342"
            stroke="#F4D58D"
            strokeWidth="5"
            strokeLinecap="round"
            strokeOpacity="0.45"
          />
          <circle
            cx="312"
            cy="68"
            r="38"
            fill="none"
            stroke="#F4D58D"
            strokeWidth="1.5"
            strokeOpacity="0.3"
          />
        </svg>

        <div className="relative z-10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#F4D58D]">
              Verse of the Day
            </span>
            <button
              type="button"
              onClick={handleListenVerse}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-xl min-h-[36px] bg-white/15 hover:bg-white/25 text-[#FFF9F0] backdrop-blur-xs"
            >
              <Volume2 className="w-4 h-4" />
              Listen
            </button>
          </div>

          <blockquote className="font-reading text-lg sm:text-2xl leading-relaxed text-[#FFF9F0]">
            “{votd.text}”
          </blockquote>

          <div className="text-xs sm:text-sm font-medium text-[#E7DEC8]">
            {votd.reference} ({votd.edition})
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Link
              href={`/bible?book=${lastBook.id}&chapter=${lastChapter}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold min-h-[48px] bg-[#D4B475] text-[#1A1A1A] hover:opacity-95 transition-opacity"
            >
              <BookOpen className="w-4 h-4" />
              Continue {lastBook.name} {lastChapter}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href={votd.href}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#F4D58D] underline-offset-4 hover:underline min-h-[44px] px-2"
            >
              Read {votd.reference}
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Quick actions">
        <Link
          href={`/bible?book=${lastBook.id}&chapter=${lastChapter}`}
          className="rounded-2xl border p-4 flex flex-col justify-between min-h-[104px] hover:opacity-90"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <BookOpen className="w-5 h-5" style={{ color: "var(--gp-gold)" }} />
          <div>
            <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
              Continue Reading
            </div>
            <div className="font-semibold text-sm mt-0.5">
              {lastBook.name} {lastChapter}
            </div>
          </div>
        </Link>

        <Link
          href="/pray"
          className="rounded-2xl border p-4 flex flex-col justify-between min-h-[104px] hover:opacity-90"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <HeartHandshake className="w-5 h-5" style={{ color: "var(--gp-wine)" }} />
          <div>
            <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
              Prayer &amp; Beads
            </div>
            <div className="font-semibold text-sm mt-0.5">Rosary &amp; Rope</div>
          </div>
        </Link>

        <Link
          href="/explore#ai-guide"
          className="rounded-2xl border p-4 flex flex-col justify-between min-h-[104px] hover:opacity-90"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <Sparkles className="w-5 h-5" style={{ color: "var(--gp-blue)" }} />
          <div>
            <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
              Workers AI
            </div>
            <div className="font-semibold text-sm mt-0.5">AI Bible Guide</div>
          </div>
        </Link>

        <Link
          href="/explore"
          className="rounded-2xl border p-4 flex flex-col justify-between min-h-[104px] hover:opacity-90"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <Compass className="w-5 h-5" style={{ color: "var(--gp-gold)" }} />
          <div>
            <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
              Topics &amp; Search
            </div>
            <div className="font-semibold text-sm mt-0.5">Explore Faith</div>
          </div>
        </Link>
      </section>

      {/* Daily Devotional & Prayer */}
      <div className="grid gap-4 md:grid-cols-2">
        <section
          className="rounded-2xl border p-5 space-y-3"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--gp-gold)" }}>
            Daily Devotional • {devotional.category}
          </div>
          <h2 className="font-display text-lg font-semibold">{devotional.title}</h2>
          <p className="text-xs font-medium" style={{ color: "var(--gp-muted)" }}>
            {devotional.reference} ({devotional.edition})
          </p>
          <p className="text-sm leading-relaxed">{devotional.reflection}</p>
          <div
            className="p-3 rounded-xl text-xs leading-relaxed"
            style={{ backgroundColor: "var(--gp-surface-alt)" }}
          >
            <strong>Practice:</strong> {devotional.application}
          </div>
        </section>

        {dailyPrayer && (
          <section
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--gp-wine)" }}>
                {dailyPrayer.title}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAudio({ title: dailyPrayer.title, subtitle: dailyPrayer.tradition, isPlaying: true });
                  speakText(dailyPrayer.text, { onEnd: () => setAudio({ isPlaying: false }) });
                }}
                className="text-xs px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
                style={{ backgroundColor: "var(--gp-surface-alt)" }}
              >
                <Volume2 className="w-3.5 h-3.5" /> Listen
              </button>
            </div>
            <p className="font-reading text-sm leading-relaxed whitespace-pre-line">
              {dailyPrayer.text}
            </p>
            <div className="text-xs pt-1" style={{ color: "var(--gp-muted)" }}>
              {dailyPrayer.source}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
