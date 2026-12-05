import React from "react";
import { BIBLE_TIMELINE } from "@/data/study";

export default function TimelinePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Bible Timeline</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Overview of biblical eras, distinguishing narrative chronology from debated dates.
        </p>
      </div>

      <div className="space-y-3">
        {BIBLE_TIMELINE.map((item, i) => (
          <article
            key={item.era}
            className="rounded-2xl border p-5 space-y-1.5"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                Era {i + 1} • {item.approx}
              </span>
              <span className="text-xs" style={{ color: "var(--gp-muted)" }}>
                {item.books}
              </span>
            </div>
            <h2 className="font-display text-lg font-semibold">{item.era}</h2>
            <p className="text-sm">{item.summary}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
