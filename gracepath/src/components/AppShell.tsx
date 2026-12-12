"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Compass,
  Headphones,
  HeartHandshake,
  Home,
  Moon,
  NotebookPen,
  Pause,
  Play,
  Repeat,
  Search,
  Settings,
  Square,
  Sun,
  X,
} from "lucide-react";
import { useGraceStore } from "@/stores/useGraceStore";
import { NotePad } from "@/components/NotePad";
import { stopSpeaking } from "@/lib/tts";
import {
  getAudioSnapshot,
  playSacredTrack,
  stopSacredTrack,
  subscribeAudioPlayer,
  toggleAudioLoop,
} from "@/lib/audioPlayer";
import { getActivePad, SACRED_PADS, stopPad, subscribePad } from "@/lib/pads";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/bible", label: "Bible", icon: BookOpen },
  { href: "/pray", label: "Pray", icon: HeartHandshake },
  { href: "/listen", label: "Listen", icon: Headphones },
  { href: "/explore", label: "Explore", icon: Compass },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const theme = useGraceStore((s) => s.theme);
  const setTheme = useGraceStore((s) => s.setTheme);
  const audio = useGraceStore((s) => s.audio);
  const setAudio = useGraceStore((s) => s.setAudio);
  const [notesOpen, setNotesOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);

  const cycleTheme = () => {
    const next = theme === "light" ? "sepia" : theme === "sepia" ? "dark" : "light";
    setTheme(next);
  };

  const [playerSnap, setPlayerSnap] = useState(getAudioSnapshot);
  const [activePad, setActivePad] = useState(getActivePad);

  useEffect(() => {
    const unsubAudio = subscribeAudioPlayer(() => setPlayerSnap(getAudioSnapshot()));
    const unsubPad = subscribePad(() => setActivePad(getActivePad()));
    return () => {
      unsubAudio();
      unsubPad();
    };
  }, []);

  const stopAudio = () => {
    stopSpeaking();
    stopSacredTrack();
    stopPad();
    setAudio({ isPlaying: false, activeVerse: null });
  };

  const padInfo = activePad ? SACRED_PADS.find((p) => p.id === activePad) : null;
  const showMiniPlayer = audio.isPlaying || Boolean(playerSnap.track) || Boolean(padInfo);

  return (
    <div className="min-h-dvh flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside
        className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r px-4 py-6"
        style={{
          backgroundColor: "var(--gp-surface)",
          borderColor: "var(--gp-border)",
        }}
      >
        <Link href="/" className="flex items-center gap-3 px-2 mb-6">
          <img src="/logo.svg" alt="GracePath" className="w-9 h-9 rounded-lg" />
          <div>
            <div className="font-display font-semibold text-lg leading-tight">GracePath</div>
            <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
              Walk by Faith
            </div>
          </div>
        </Link>

        <nav className="flex-1 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="gp-tap relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium min-h-[44px]"
                style={{
                  backgroundColor: active ? "var(--gp-surface-alt)" : "transparent",
                  color: active ? "var(--gp-blue)" : "var(--gp-muted)",
                }}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full"
                    style={{ backgroundColor: "var(--gp-gold-soft)" }}
                  />
                )}
                <Icon
                  className="w-5 h-5"
                  style={{ color: active ? "var(--gp-gold)" : "currentColor" }}
                />
                <span>{label}</span>
              </Link>
            );
          })}
          <Link
            href="/settings"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[44px]"
            style={{
              backgroundColor: pathname === "/settings" ? "var(--gp-surface-alt)" : "transparent",
            }}
          >
            <Settings className="w-5 h-5" style={{ color: "var(--gp-muted)" }} />
            <span>Settings</span>
          </Link>
        </nav>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col md:pl-64">
        {/* Top Header */}
        <header
          className="sticky top-0 z-30 border-b px-4 py-3 flex items-center justify-between backdrop-blur-md"
          style={{
            backgroundColor: "color-mix(in srgb, var(--gp-surface) 90%, transparent)",
            borderColor: "var(--gp-border)",
          }}
        >
          <Link href="/" className="flex items-center gap-2.5 md:hidden">
            <img src="/logo.svg" alt="GracePath" className="w-8 h-8 rounded-lg" />
            <span className="font-display font-semibold text-base">GracePath</span>
          </Link>

          <div className="hidden md:block text-sm" style={{ color: "var(--gp-muted)" }}>
            Walk by Faith. Live by Grace.
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNotesOpen(true)}
              aria-label="Open notes"
              title="Notes"
              className="p-2.5 rounded-xl hover:opacity-80 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <NotebookPen className="w-5 h-5" />
            </button>
            <Link
              href="/explore"
              aria-label="Search scripture and prayers"
              className="p-2.5 rounded-xl hover:opacity-80 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <Search className="w-5 h-5" />
            </Link>
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`Switch theme (current: ${theme})`}
              title={`Theme: ${theme}`}
              className="p-2.5 rounded-xl hover:opacity-80 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              {theme === "dark" ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
            <Link
              href="/settings"
              aria-label="Settings"
              className="p-2.5 rounded-xl hover:opacity-80 min-w-[44px] min-h-[44px] flex items-center justify-center md:hidden"
            >
              <Settings className="w-5 h-5" />
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-5 pb-36 md:pb-24 max-w-4xl w-full mx-auto">
          {children}
        </main>

        {/* Persistent Mini Audio Player */}
        {showMiniPlayer && (
          <div
            role="region"
            aria-label="Audio mini player"
            className="gp-tap fixed bottom-16 md:bottom-4 left-3 right-3 md:left-auto md:right-6 md:w-88 z-40 rounded-2xl border shadow-lg px-4 py-2.5 flex items-center justify-between gap-2"
            style={{
              backgroundColor: "var(--gp-surface)",
              borderColor: "var(--gp-border-strong)",
            }}
          >
            <Link href="/listen" className="min-w-0 flex-1">
              <div className="text-xs font-semibold truncate">
                {playerSnap.track
                  ? playerSnap.track.title
                  : padInfo
                  ? padInfo.title
                  : audio.title}
              </div>
              <div className="text-[11px] truncate" style={{ color: "var(--gp-muted)" }}>
                {playerSnap.track
                  ? `${playerSnap.track.artist} • ${playerSnap.track.duration}`
                  : padInfo
                  ? "0 KB Sacred Pad • Offline"
                  : `${audio.subtitle} • ${audio.rate}x`}
              </div>
            </Link>
            <div className="flex items-center gap-1 shrink-0">
              {playerSnap.track && (
                <>
                  <button
                    type="button"
                    onClick={toggleAudioLoop}
                    aria-pressed={playerSnap.loop}
                    aria-label="Toggle loop"
                    className="p-2 rounded-lg min-w-[38px] min-h-[38px] flex items-center justify-center border"
                    style={{
                      borderColor: playerSnap.loop ? "var(--gp-gold)" : "var(--gp-border)",
                      color: playerSnap.loop ? "var(--gp-gold)" : "var(--gp-muted)",
                    }}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => playerSnap.track && playSacredTrack(playerSnap.track)}
                    aria-label={playerSnap.playing ? "Pause track" : "Play track"}
                    className="gp-btn-primary p-2 rounded-lg min-w-[38px] min-h-[38px] flex items-center justify-center"
                  >
                    {playerSnap.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={stopAudio}
                aria-label="Stop audio"
                className="p-2 rounded-lg min-w-[38px] min-h-[38px] flex items-center justify-center"
                style={{ backgroundColor: "var(--gp-surface-alt)" }}
              >
                {playerSnap.track || padInfo ? <X className="w-4 h-4" /> : <Square className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t flex items-center justify-around px-1 py-1"
          style={{
            backgroundColor: "var(--gp-surface)",
            borderColor: "var(--gp-border)",
            paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))",
          }}
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="gp-tap flex flex-col items-center justify-center py-1.5 px-2 rounded-xl min-w-[56px] min-h-[48px] text-[11px] font-medium"
                style={{
                  color: active ? "var(--gp-gold)" : "var(--gp-muted)",
                  backgroundColor: active ? "var(--gp-surface-alt)" : "transparent",
                }}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <NotePad open={notesOpen} onClose={() => setNotesOpen(false)} />
    </div>
  );
}
