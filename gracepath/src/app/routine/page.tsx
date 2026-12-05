"use client";

import React from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { useGraceStore } from "@/stores/useGraceStore";

const ROUTINE_ITEMS = [
  { id: "morning-prayer", label: "Morning Prayer & Gratitude" },
  { id: "scripture", label: "Daily Scripture Reading" },
  { id: "devotional", label: "Daily Devotional Reflection" },
  { id: "beads", label: "Rosary / Jesus Prayer / Stillness" },
  { id: "memorize", label: "Review a Memory Verse" },
  { id: "evening-prayer", label: "Evening Prayer of Rest" },
];

const EMPTY_CHECKS: string[] = [];

export default function RoutinePage() {
  const todayKey = new Date().toISOString().slice(0, 10);
  const checks = useGraceStore((s) => s.routineChecks[todayKey] ?? EMPTY_CHECKS);
  const toggleRoutineItem = useGraceStore((s) => s.toggleRoutineItem);

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-semibold">Spiritual Routine</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Today ({todayKey}) • Gentle rhythm for prayer and scripture, with no guilt scoring.
        </p>
      </div>

      <section
        className="rounded-2xl border p-5 space-y-2.5"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        {ROUTINE_ITEMS.map((item) => {
          const done = checks.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleRoutineItem(todayKey, item.id)}
              className="w-full flex items-center gap-3 rounded-xl border px-4 py-3 text-left min-h-[48px]"
              style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
            >
              {done ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: "var(--gp-gold)" }} />
              ) : (
                <Circle className="w-5 h-5 shrink-0" style={{ color: "var(--gp-muted)" }} />
              )}
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          );
        })}
      </section>
    </div>
  );
}
