"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Compass,
  Headphones,
  HeartHandshake,
  Home,
  Moon,
  Pause,
  Play,
  Search,
  Settings,
  Square,
  Sun,
} from "lucide-react";
import { useGraceStore } from "@/stores/useGraceStore";
import { stopSpeaking } from "@/lib/tts";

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
  const tradition = useGraceStore((s) => s.tradition);
  const audio = useGraceStore((s) => s.audio);
  const setAudio = useGraceStore((s) => s.setAudio);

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

  const stopAudio = () => {
    stopSpeaking();
    setAudio({ isPlaying: false, activeVerse: null });
  };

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
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[44px]"
                style={{
                  backgroundColor: active ? "var(--gp-surface-alt)" : "transparent",
                  color: active ? "var(--gp-blue)" : "var(--gp-text)",
                }}
              >
                <Icon className="w-5 h-5" style={{ color: active ? "var(--gp-gold)" : "var(--gp-muted)" }} />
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

        <div
          className="mt-4 p-3 rounded-xl border text-xs"
          style={{
            backgroundColor: "var(--gp-bg)",
            borderColor: "var(--gp-border)",
            color: "var(--gp-muted)",
          }}
        >
          <div className="font-medium mb-0.5" style={{ color: "var(--gp-text)" }}>
            Tradition
          </div>
          {tradition}
        </div>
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
        {audio.isPlaying && (
          <div
            className="fixed bottom-16 md:bottom-4 left-3 right-3 md:left-auto md:right-6 md:w-80 z-40 rounded-2xl border shadow-lg px-4 py-2.5 flex items-center justify-between gap-3"
            style={{
              backgroundColor: "var(--gp-surface)",
              borderColor: "var(--gp-gold)",
            }}
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{audio.title}</div>
              <div className="text-[11px] truncate" style={{ color: "var(--gp-muted)" }}>
                {audio.subtitle} • {audio.rate}x
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={stopAudio}
                aria-label="Stop audio"
                className="p-2 rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center"
                style={{ backgroundColor: "var(--gp-surface-alt)" }}
              >
                <Square className="w-4 h-4" />
              </button>
              <Link
                href="/listen"
                aria-label="Open audio player"
                className="p-2 rounded-lg min-w-[40px] min-h-[40px] flex items-center justify-center"
                style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
              >
                {audio.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </Link>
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
                className="flex flex-col items-center justify-center py-1.5 px-2 rounded-xl min-w-[56px] min-h-[48px] text-[11px] font-medium"
                style={{
                  color: active ? "var(--gp-gold)" : "var(--gp-muted)",
                }}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
