"use client";

import React from "react";
import { Bell, Headphones, Play, Square, Volume2 } from "lucide-react";
import { BIBLE_CHAPTERS } from "@/data/bible";
import { WORSHIP_TRACKS } from "@/data/devotionals";
import { useGraceStore } from "@/stores/useGraceStore";
import { playSoftChime, speakText, stopSpeaking } from "@/lib/tts";

export default function ListenPage() {
  const audio = useGraceStore((s) => s.audio);
  const setAudio = useGraceStore((s) => s.setAudio);

  const playChapter = (bookName: string, chapter: number, edition: string, text: string) => {
    setAudio({
      title: `${bookName} ${chapter}`,
      subtitle: `${edition} Audio Narration`,
      isPlaying: true,
    });
    speakText(text, {
      rate: audio.rate,
      onEnd: () => setAudio({ isPlaying: false }),
      onError: () => setAudio({ isPlaying: false }),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Listen</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
            Device-based Audio Bible narration and contemplative worship chimes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: "var(--gp-muted)" }}>
            Speed:
          </span>
          {[0.75, 1, 1.25, 1.5].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setAudio({ rate: r })}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[36px]"
              style={{
                backgroundColor: audio.rate === r ? "var(--gp-blue)" : "var(--gp-surface)",
                color: audio.rate === r ? "#FFF9F0" : "var(--gp-text)",
                borderColor: "var(--gp-border)",
              }}
            >
              {r}x
            </button>
          ))}
        </div>
      </div>

      {/* Audio Bible Chapters */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold flex items-center gap-2">
          <Headphones className="w-5 h-5" style={{ color: "var(--gp-gold)" }} />
          Audio Bible Chapters (Web Speech TTS)
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {BIBLE_CHAPTERS.filter((c) => c.edition === "WEB").map((ch) => {
            const fullText = ch.verses.map((v) => v.text).join(" ");
            return (
              <div
                key={`${ch.edition}:${ch.bookId}:${ch.chapter}`}
                className="rounded-2xl border p-4 flex items-center justify-between gap-3"
                style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm">
                    {ch.bookName} {ch.chapter} ({ch.edition})
                  </div>
                  <div className="text-xs truncate" style={{ color: "var(--gp-muted)" }}>
                    {ch.summary}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => playChapter(ch.bookName, ch.chapter, ch.edition, fullText)}
                  className="p-2.5 rounded-xl min-w-[44px] min-h-[44px] flex items-center justify-center"
                  style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
                  aria-label={`Play ${ch.bookName} ${ch.chapter}`}
                >
                  <Play className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Public-Domain Hymns & Contemplative Chimes */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Volume2 className="w-5 h-5" style={{ color: "var(--gp-wine)" }} />
            Hymns, Chants &amp; Stillness Bell
          </h2>
          {audio.isPlaying && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setAudio({ isPlaying: false });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs"
              style={{ borderColor: "var(--gp-border)" }}
            >
              <Square className="w-3.5 h-3.5" /> Stop Playback
            </button>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {WORSHIP_TRACKS.map((track) => (
            <article
              key={track.id}
              className="rounded-2xl border p-4 space-y-2.5"
              style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                    {track.category} • {track.tradition}
                  </span>
                  <h3 className="font-semibold text-sm mt-0.5">{track.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSoftChime(track.toneHz, 1.5);
                    setAudio({ title: track.title, subtitle: track.license, isPlaying: true });
                    speakText(track.lyricsExcerpt, {
                      rate: 0.9,
                      onEnd: () => setAudio({ isPlaying: false }),
                    });
                  }}
                  className="p-2 rounded-xl min-w-[40px] min-h-[40px] flex items-center justify-center"
                  style={{ backgroundColor: "var(--gp-surface-alt)" }}
                  aria-label={`Play ${track.title}`}
                >
                  <Bell className="w-4 h-4" />
                </button>
              </div>
              <p className="font-reading text-xs italic leading-relaxed">{track.lyricsExcerpt}</p>
              <div className="text-[11px]" style={{ color: "var(--gp-muted)" }}>
                License: {track.license} • {track.durationLabel}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
