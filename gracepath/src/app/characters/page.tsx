import React from "react";
import { BIBLICAL_CHARACTERS } from "@/data/study";

export default function CharactersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Biblical Characters</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Key figures across the Old and New Testaments with scripture references.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {BIBLICAL_CHARACTERS.map((c) => (
          <article
            key={c.id}
            className="rounded-2xl border p-5 space-y-2"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
              {c.role}
            </div>
            <h2 className="font-display text-lg font-semibold">{c.name}</h2>
            <p className="text-sm leading-relaxed">{c.summary}</p>
            <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
              References: {c.references}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
