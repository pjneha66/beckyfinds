"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { create } from "zustand";

type Track = { title: string; artist: string; url: string; local?: boolean };

export const useAudioPlayer = create<{ track?: Track; select: (next?: Track) => void }>((set, get) => ({
  select(next) {
    const previous = get().track;
    if (previous?.local) URL.revokeObjectURL(previous.url);
    set({ track: next });
  },
}));

export function MiniPlayer() {
  const { track, select } = useAudioPlayer();
  const audio = useRef<HTMLAudioElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!track || !navigator.mediaSession || !("MediaMetadata" in window)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist });
    return () => { navigator.mediaSession.metadata = null; };
  }, [track]);

  if (!track) return null;

  return <section className="sticky bottom-20 z-40 mx-2 mb-20 flex flex-wrap items-center gap-2 rounded-2xl border bg-background p-3 dark:bg-dark-surface" aria-label="Current audio">
    <div className="min-w-0 flex-1">
      <p className="truncate font-semibold">{track.title}</p>
      <p className="text-sm">{track.artist}</p>
    </div>
    <button className="btn-icon" aria-label="Close player" onClick={() => { select(); setError(""); }}><X size={18} /></button>
    <audio ref={audio} key={track.url} src={track.url} controls preload="none" className="w-full" aria-label={track.title}
      onError={() => setError(track.url)} />
    {error === track.url && <p role="alert">This audio could not be loaded.</p>}
  </section>;
}
