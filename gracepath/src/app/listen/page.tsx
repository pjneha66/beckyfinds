"use client";

import React, { useEffect, useState } from "react";
import {
  Bell,
  Headphones,
  Music,
  Pause,
  Play,
  Repeat,
  Square,
  Upload,
  Volume2,
  Waves,
} from "lucide-react";
import { BIBLE_CHAPTERS } from "@/data/bible";
import { useGraceStore } from "@/stores/useGraceStore";
import { playSoftChime, speakText, stopSpeaking } from "@/lib/tts";
import {
  getActivePad,
  SACRED_PADS,
  startPad,
  stopPad,
  subscribePad,
} from "@/lib/pads";
import {
  getAudioSnapshot,
  playSacredTrack,
  SACRED_TRACKS,
  stopSacredTrack,
  subscribeAudioPlayer,
  toggleAudioLoop,
  type SacredTrack,
} from "@/lib/audioPlayer";

type ListenCategory = "All" | "Sacred Pads" | "Hymns" | "Chants" | "Instrumental" | "Bible TTS";

const CATEGORIES: ListenCategory[] = [
  "All",
  "Sacred Pads",
  "Hymns",
  "Chants",
  "Instrumental",
  "Bible TTS",
];

export default function ListenPage() {
  const audio = useGraceStore((s) => s.audio);
  const setAudio = useGraceStore((s) => s.setAudio);

  const [category, setCategory] = useState<ListenCategory>("All");
  const [activePad, setActivePad] = useState(getActivePad);
  const [playerSnap, setPlayerSnap] = useState(getAudioSnapshot);
  const [localTracks, setLocalTracks] = useState<SacredTrack[]>([]);

  useEffect(() => {
    const unsubPad = subscribePad(() => setActivePad(getActivePad()));
    const unsubAudio = subscribeAudioPlayer(() => setPlayerSnap(getAudioSnapshot()));
    return () => {
      unsubPad();
      unsubAudio();
    };
  }, []);

  const handleImportAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const track: SacredTrack = {
      id: `local-${Date.now()}`,
      title: file.name.replace(/\.[^.]+$/, ""),
      artist: "Device Audio",
      category: "Local",
      duration: "Local",
      license: "User File",
      url,
    };
    setLocalTracks((prev) => [track, ...prev]);
    stopPad();
    stopSpeaking();
    playSacredTrack(track);
    e.target.value = "";
  };

  const playChapter = (bookName: string, chapter: number, edition: string, text: string) => {
    stopSacredTrack();
    stopPad();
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

  const allTracks = [...localTracks, ...SACRED_TRACKS];
  const filteredTracks =
    category === "All"
      ? allTracks
      : category === "Hymns" || category === "Chants" || category === "Instrumental"
      ? allTracks.filter((t) => t.category === category || t.category === "Local")
      : [];

  const showPads = category === "All" || category === "Sacred Pads";
  const showTracks =
    category === "All" ||
    category === "Hymns" ||
    category === "Chants" ||
    category === "Instrumental";
  const showTts = category === "All" || category === "Bible TTS";

  return (
    <div className="space-y-6 overflow-x-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold">Listen</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
            Sacred hymns, Gregorian chants, 0-KB offline pads, and Audio Bible.
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs" style={{ color: "var(--gp-muted)" }}>
            TTS Speed:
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

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Audio categories">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className="shrink-0 px-3.5 py-2 rounded-full border text-xs font-semibold min-h-[40px]"
              style={{
                backgroundColor: active ? "var(--gp-blue)" : "var(--gp-surface)",
                color: active ? "#FFF9F0" : "var(--gp-text)",
                borderColor: active ? "var(--gp-blue)" : "var(--gp-border)",
              }}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Import Audio From Device + Stillness Bell */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label
          htmlFor="gp-audio-file"
          className="cursor-pointer inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold min-h-[44px] shadow-xs"
          style={{
            backgroundColor: "#1E1E1E",
            borderColor: "#D4B475",
            color: "#F4D58D",
          }}
        >
          <Upload className="w-4 h-4" />
          Import audio from device
          <input
            id="gp-audio-file"
            type="file"
            accept="audio/*"
            onChange={handleImportAudio}
            className="sr-only"
          />
        </label>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => playSoftChime()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium min-h-[44px]"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <Bell className="w-4 h-4" style={{ color: "var(--gp-gold)" }} />
            Stillness Bell
          </button>

          {(audio.isPlaying || playerSnap.playing || activePad) && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                stopSacredTrack();
                stopPad();
                setAudio({ isPlaying: false });
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs min-h-[44px]"
              style={{ borderColor: "var(--gp-border)" }}
            >
              <Square className="w-3.5 h-3.5" /> Stop
            </button>
          )}
        </div>
      </div>

      {/* 0-KB Offline Sacred Pads */}
      {showPads && (
        <section className="space-y-3" aria-label="Sacred Pads">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <Waves className="w-5 h-5" style={{ color: "var(--gp-gold)" }} />
            Sacred Pads (0 KB Offline)
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {SACRED_PADS.map((pad) => {
              const isOn = activePad === pad.id;
              return (
                <div
                  key={pad.id}
                  className="min-w-0 rounded-2xl border p-4 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: "var(--gp-surface)",
                    borderColor: isOn ? "var(--gp-gold)" : "var(--gp-border)",
                  }}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{pad.title}</div>
                    <div className="text-xs truncate" style={{ color: "var(--gp-muted)" }}>
                      {pad.subtitle}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopSacredTrack();
                      stopSpeaking();
                      startPad(pad.id);
                    }}
                    aria-pressed={isOn}
                    aria-label={isOn ? `Stop ${pad.title}` : `Play ${pad.title}`}
                    className="shrink-0 p-2.5 rounded-xl min-w-[44px] min-h-[44px] flex items-center justify-center"
                    style={{
                      backgroundColor: isOn ? "var(--gp-wine)" : "var(--gp-blue)",
                      color: "#FFF9F0",
                    }}
                  >
                    {isOn ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Hymns, Chants & Instrumentals */}
      {showTracks && (
        <section className="space-y-3" aria-label="Sacred Hymns and Chants">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Music className="w-5 h-5" style={{ color: "var(--gp-wine)" }} />
              Hymns, Chants &amp; Instrumentals
            </h2>
            <button
              type="button"
              onClick={toggleAudioLoop}
              aria-pressed={playerSnap.loop}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium min-h-[36px]"
              style={{
                borderColor: playerSnap.loop ? "var(--gp-gold)" : "var(--gp-border)",
                color: playerSnap.loop ? "var(--gp-gold)" : "var(--gp-muted)",
              }}
            >
              <Repeat className="w-3.5 h-3.5" />
              Loop {playerSnap.loop ? "On" : "Off"}
            </button>
          </div>

          {playerSnap.error && (
            <p className="text-xs" style={{ color: "var(--gp-wine)" }}>
              {playerSnap.error}
            </p>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {filteredTracks.map((track) => {
              const isCurrent = playerSnap.track?.id === track.id;
              const isPlaying = isCurrent && playerSnap.playing;
              return (
                <div
                  key={track.id}
                  className="min-w-0 rounded-2xl border p-4 flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: "var(--gp-surface)",
                    borderColor: isCurrent ? "var(--gp-gold)" : "var(--gp-border)",
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">{track.title}</div>
                    <div className="text-xs truncate" style={{ color: "var(--gp-muted)" }}>
                      {track.artist} • {track.duration} • {track.license}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      stopPad();
                      stopSpeaking();
                      playSacredTrack(track);
                    }}
                    aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                    className="shrink-0 p-2.5 rounded-xl min-w-[44px] min-h-[44px] flex items-center justify-center"
                    style={{
                      backgroundColor: isPlaying ? "var(--gp-wine)" : "var(--gp-blue)",
                      color: "#FFF9F0",
                    }}
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Audio Bible Chapters */}
      {showTts && (
        <section className="space-y-3" aria-label="Audio Bible Chapters">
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
                  className="min-w-0 rounded-2xl border p-4 flex items-center justify-between gap-3"
                  style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm truncate">
                      {ch.bookName} {ch.chapter} ({ch.edition})
                    </div>
                    <div className="text-xs truncate" style={{ color: "var(--gp-muted)" }}>
                      {ch.summary}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => playChapter(ch.bookName, ch.chapter, ch.edition, fullText)}
                    className="shrink-0 p-2.5 rounded-xl min-w-[44px] min-h-[44px] flex items-center justify-center"
                    style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
                    aria-label={`Play ${ch.bookName} ${ch.chapter}`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
