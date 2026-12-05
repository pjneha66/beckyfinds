"use client";

import React, { useState } from "react";
import { LIFE_OF_JESUS, MIRACLES_AND_PARABLES } from "@/data/study";

export default function JesusPage() {
  const [tab, setTab] = useState<"timeline" | "miracles" | "parables">("timeline");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Life &amp; Teachings of Jesus</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Gospel timeline, miracles, and parables with verified scripture references.
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          { id: "timeline", label: "Life Timeline" },
          { id: "miracles", label: "Miracles" },
          { id: "parables", label: "Parables" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as "timeline" | "miracles" | "parables")}
            className="px-4 py-2 rounded-xl border text-sm font-medium min-h-[44px]"
            style={{
              backgroundColor: tab === t.id ? "var(--gp-blue)" : "var(--gp-surface)",
              color: tab === t.id ? "#FFF9F0" : "var(--gp-text)",
              borderColor: tab === t.id ? "var(--gp-blue)" : "var(--gp-border)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "timeline" && (
        <div className="space-y-3">
          {LIFE_OF_JESUS.map((ev) => (
            <article
              key={ev.id}
              className="rounded-2xl border p-4 space-y-1.5"
              style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                  {ev.period} • {ev.location}
                </span>
                <span className="text-xs" style={{ color: "var(--gp-muted)" }}>
                  {ev.references}
                </span>
              </div>
              <h2 className="font-display text-lg font-semibold">{ev.title}</h2>
              <p className="text-sm">{ev.summary}</p>
              {ev.chronologyNote && (
                <p className="text-xs italic" style={{ color: "var(--gp-muted)" }}>
                  Note: {ev.chronologyNote}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {(tab === "miracles" || tab === "parables") && (
        <div className="grid gap-3 md:grid-cols-2">
          {MIRACLES_AND_PARABLES.filter((m) =>
            tab === "miracles" ? m.kind === "Miracle" : m.kind === "Parable"
          ).map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border p-4 space-y-1.5"
              style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
            >
              <span className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                {item.kind} • {item.reference}
              </span>
              <h2 className="font-display text-lg font-semibold">{item.title}</h2>
              <p className="text-sm">{item.summary}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
