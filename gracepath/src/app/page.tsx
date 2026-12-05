"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Compass,
  HeartHandshake,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useGraceStore } from "@/stores/useGraceStore";
import { BIBLE_BOOKS } from "@/data/bible";
import { DAILY_DEVOTIONALS } from "@/data/devotionals";
import { PRAYERS } from "@/data/prayers";
import type { ChristianTradition } from "@/data/types";
import { speakText } from "@/lib/tts";

const TRADITIONS: ChristianTradition[] = [
  "All Christians",
  "Catholic",
  "Protestant",
  "Eastern Orthodox",
  "Oriental Orthodox",
  "Anglican",
  "Other",
  "Prefer not to specify",
];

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
  const setOnboardingDone = useGraceStore((s) => s.setOnboardingDone);
  const tradition = useGraceStore((s) => s.tradition);
  const setTradition = useGraceStore((s) => s.setTradition);
  const edition = useGraceStore((s) => s.edition);
  const setEdition = useGraceStore((s) => s.setEdition);
  const lastBookId = useGraceStore((s) => s.lastBookId);
  const lastChapter = useGraceStore((s) => s.lastChapter);
  const chaptersRead = useGraceStore((s) => s.chaptersRead);
  const bookmarks = useGraceStore((s) => s.bookmarks);
  const setAudio = useGraceStore((s) => s.setAudio);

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
      {/* Skippable Onboarding */}
      {!onboardingDone && (
        <section
          aria-label="Welcome setup"
          className="rounded-2xl border p-5 space-y-4"
          style={{
            backgroundColor: "var(--gp-surface)",
            borderColor: "var(--gp-gold)",
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span
                className="inline-block text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-2"
                style={{ backgroundColor: "var(--gp-surface-alt)", color: "var(--gp-gold)" }}
              >
                Welcome to GracePath
              </span>
              <h1 className="font-display text-xl font-semibold">
                Personalize your spiritual companion
              </h1>
              <p className="text-sm mt-1" style={{ color: "var(--gp-muted)" }}>
                Optional, private, and stored only on your device. You can skip or change this anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOnboardingDone(true)}
              aria-label="Skip onboarding"
              className="p-2 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium block mb-1.5">Christian Tradition</span>
              <select
                value={tradition}
                onChange={(e) => setTradition(e.target.value as ChristianTradition)}
                className="w-full rounded-xl border px-3 py-2.5 text-sm min-h-[44px]"
                style={{
                  backgroundColor: "var(--gp-bg)",
                  borderColor: "var(--gp-border)",
                }}
              >
                {TRADITIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="font-medium block mb-1.5">Bible Edition</span>
              <select
                value={edition}
                onChange={(e) => setEdition(e.target.value as "WEB" | "KJV")}
                className="w-full rounded-xl border px-3 py-2.5 text-sm min-h-[44px]"
                style={{
                  backgroundColor: "var(--gp-bg)",
                  borderColor: "var(--gp-border)",
                }}
              >
                <option value="WEB">World English Bible (WEB — Public Domain)</option>
                <option value="KJV">King James Version (KJV — Public Domain)</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOnboardingDone(true)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium min-h-[44px]"
              style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
            >
              Save &amp; Continue
            </button>
            <button
              type="button"
              onClick={() => setOnboardingDone(true)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium border min-h-[44px]"
              style={{ borderColor: "var(--gp-border)" }}
            >
              Skip for now
            </button>
          </div>
        </section>
      )}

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

      {/* Verse of the Day */}
      <section
        aria-label="Verse of the day"
        className="rounded-2xl border p-5 sm:p-6 space-y-3"
        style={{
          backgroundColor: "var(--gp-surface)",
          borderColor: "var(--gp-border)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: "var(--gp-gold)" }}
          >
            Verse of the Day
          </span>
          <button
            type="button"
            onClick={handleListenVerse}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg min-h-[36px]"
            style={{ backgroundColor: "var(--gp-surface-alt)" }}
          >
            <Volume2 className="w-4 h-4" />
            Listen
          </button>
        </div>
        <blockquote className="font-reading text-lg sm:text-xl leading-relaxed">
          “{votd.text}”
        </blockquote>
        <div className="flex items-center justify-between pt-1">
          <span className="text-sm font-medium" style={{ color: "var(--gp-muted)" }}>
            {votd.reference} ({votd.edition})
          </span>
          <Link
            href={votd.href}
            className="inline-flex items-center gap-1 text-sm font-medium"
            style={{ color: "var(--gp-blue)" }}
          >
            Read Chapter <ArrowRight className="w-4 h-4" />
          </Link>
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
