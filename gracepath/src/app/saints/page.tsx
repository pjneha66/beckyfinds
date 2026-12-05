import React from "react";
import { SAINTS_AND_HISTORY } from "@/data/calendar";

export default function SaintsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Saints &amp; Church History</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Faithful witnesses across early Church, Catholic, Orthodox, Anglican, and Protestant history.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {SAINTS_AND_HISTORY.map((s) => (
          <article
            key={s.name}
            className="rounded-2xl border p-5 space-y-2"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
              {s.period} • {s.tradition}
            </div>
            <h2 className="font-display text-lg font-semibold">{s.name}</h2>
            <p className="text-sm leading-relaxed">{s.summary}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
