"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Repeat, X } from "lucide-react";
import { create } from "zustand";

export type Track = {
  title: string;
  artist: string;
  url: string;
  category?: string;
  duration?: string;
  local?: boolean;
};

type AudioStore = {
  track?: Track;
  playing: boolean;
  loop: boolean;
  select: (next?: Track) => void;
  togglePlay: () => void;
  toggleLoop: () => void;
  setPlaying: (playing: boolean) => void;
};

export const useAudioPlayer = create<AudioStore>((set, get) => ({
  playing: false,
  loop: false,
  select(next) {
    const previous = get().track;
    if (previous?.local && previous.url !== next?.url) URL.revokeObjectURL(previous.url);
    set({ track: next, playing: Boolean(next) });
  },
  togglePlay() {
    set((s) => ({ playing: !s.playing }));
  },
  toggleLoop() {
    set((s) => ({ loop: !s.loop }));
  },
  setPlaying(playing) {
    set({ playing });
  },
}));

export function MiniPlayer() {
  const { track, playing, loop, select, togglePlay, toggleLoop, setPlaying } = useAudioPlayer();
  const audio = useRef<HTMLAudioElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!track || !navigator.mediaSession || !("MediaMetadata" in window)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist });
    return () => { navigator.mediaSession.metadata = null; };
  }, [track]);

  useEffect(() => {
    const el = audio.current;
    if (!el || !track) return;
    if (playing) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [playing, track]);

  if (!track) return null;

  return (
    <>
      <div className="h-28 shrink-0" aria-hidden="true" />
      <section
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-2.5 right-2.5 z-40 mx-auto max-w-xl rounded-2xl border border-saffron/35 bg-[var(--surface)]/95 p-2.5 shadow-2xl backdrop-blur-lg md:bottom-24"
        aria-label="Current audio"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? "Pause audio" : "Play audio"}
            className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-xl bg-amber-700 text-white shadow-sm transition-colors hover:bg-amber-800 active:scale-95"
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight">{track.title}</p>
            <p className="truncate text-xs text-muted">{track.artist}</p>
          </div>
          <button
            type="button"
            onClick={toggleLoop}
            aria-label="Toggle loop"
            aria-pressed={loop}
            className={`btn-icon min-w-11 ${loop ? "bg-saffron/15 text-saffron" : ""}`}
          >
            <Repeat size={17} />
          </button>
          <button
            type="button"
            className="btn-icon min-w-11"
            aria-label="Close player"
            onClick={() => { select(); setError(""); }}
          >
            <X size={18} />
          </button>
        </div>
        <audio
          ref={audio}
          key={track.url}
          src={track.url}
          loop={loop}
          controls
          preload="none"
          className="mt-2 h-9 w-full"
          aria-label={track.title}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setError(track.url)}
        />
        {error === track.url && <p role="alert" className="mt-1 text-xs text-red-500">This audio could not be loaded.</p>}
      </section>
    </>
  );
}
