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
    <section
      className="fixed bottom-20 left-2 right-2 z-40 mx-auto max-w-xl rounded-2xl border border-saffron/30 bg-background/95 p-3 shadow-xl backdrop-blur-md dark:bg-dark-surface/95"
      aria-label="Current audio"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause audio" : "Play audio"}
          className="flex min-h-12 min-w-12 shrink-0 items-center justify-center rounded-xl bg-amber-700 text-white hover:bg-amber-800 transition-colors"
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{track.title}</p>
          <p className="truncate text-xs text-muted">{track.artist}</p>
        </div>
        <button
          type="button"
          onClick={toggleLoop}
          aria-label="Toggle loop"
          aria-pressed={loop}
          className={`btn-icon ${loop ? "bg-saffron/15 text-saffron" : ""}`}
        >
          <Repeat size={17} />
        </button>
        <button
          type="button"
          className="btn-icon"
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
  );
}
