"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { LocalLink } from "@/lib/navigation";
import { getDailyRashi, RASHIS } from "@/lib/rashi";
import { RashiEmblem } from "./sacred-art";

const ELEMENT_GLOW = {
  fire: "bg-gradient-to-br from-rose-700/15 via-saffron/10 to-amber-500/10 border-rose-500/30",
  water: "bg-gradient-to-br from-indigo-700/15 via-teal-600/10 to-sky-500/10 border-teal-500/30",
  earth: "bg-gradient-to-br from-emerald-700/15 via-saffron/10 to-amber-500/10 border-emerald-500/30",
  air: "bg-gradient-to-br from-violet-700/15 via-saffron/10 to-amber-400/10 border-violet-500/30",
} as const;

export function DailyRashi({ compact = false }: { compact?: boolean }) {
  const [selectedId, setSelectedId] = useState("mesha");
  const [now, setNow] = useState<Date>();

  useEffect(() => {
    setNow(new Date());
    try {
      const saved = localStorage.getItem("moksha-rashi");
      if (saved && RASHIS.some((r) => r.id === saved)) setSelectedId(saved);
    } catch {
      // ignore storage unavailability
    }
  }, []);

  const daily = getDailyRashi(selectedId, now);

  function choose(id: string) {
    setSelectedId(id);
    try {
      localStorage.setItem("moksha-rashi", id);
    } catch {
      // ignore
    }
  }

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="pill-badge">
            <Sparkles size={13} /> Daily Rashi
          </span>
          <span className="text-xs text-muted">{daily.date}</span>
        </div>
        {compact && (
          <LocalLink href="/rashi" className="text-xs font-semibold text-saffron hover:underline">
            Full Rashifal →
          </LocalLink>
        )}
      </div>

      <div
        className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        role="group"
        aria-label="Select Rashi"
      >
        {RASHIS.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => choose(r.id)}
            aria-pressed={r.id === selectedId}
            className={`inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
              r.id === selectedId
                ? "border-saffron bg-saffron/15 font-semibold text-saffron shadow-sm"
                : "border-[var(--border)] bg-[var(--surface-elevated)]/30 text-muted hover:text-foreground"
            }`}
          >
            <RashiEmblem id={r.id} className="h-5 w-5 shrink-0" />
            <span>{r.english}</span>
          </button>
        ))}
      </div>

      <div className={`rounded-2xl border p-4 space-y-3 transition-colors ${ELEMENT_GLOW[daily.rashi.elementKey]}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-saffron/15 text-saffron">
              <RashiEmblem id={daily.rashi.id} className="h-9 w-9" />
            </div>
            <div>
              <h2 className="text-lg font-bold">
                {daily.rashi.english}
              </h2>
              <p lang="sa" className="serif-hi text-sm text-saffron">{daily.rashi.sanskrit}</p>
            </div>
          </div>
          <span className="text-xs text-muted">
            {daily.rashi.graha} · {daily.rashi.element}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-foreground">{daily.guidance}</p>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3 text-xs">
          <div className="space-y-1">
            <div className="flex flex-wrap gap-3 text-muted">
              <span>Color: <strong className="text-foreground">{daily.color}</strong></span>
              <span>Number: <strong className="text-foreground">{daily.luckyNumber}</strong></span>
            </div>
            <p className="text-muted">
              Mantra: <span lang="sa" className="serif-hi font-medium text-foreground">{daily.rashi.mantra}</span>
            </p>
          </div>
          <LocalLink
            href={`/jaap?mantra=${daily.rashi.jaapMantraId}`}
            className="btn-primary w-full px-4 text-xs sm:w-auto"
          >
            Chant in Jaap <ArrowRight size={14} />
          </LocalLink>
        </div>
      </div>

      <p className="text-xs text-muted">For reflection and entertainment, not predictive advice.</p>
    </section>
  );
}
