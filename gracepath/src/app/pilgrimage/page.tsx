import React from "react";
import { PILGRIMAGE_SITES } from "@/data/learning";

export default function PilgrimagePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Pilgrimage &amp; Historic Churches</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Verified Christian pilgrimage destinations and historic sanctuaries around the world.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {PILGRIMAGE_SITES.map((site) => (
          <article
            key={site.name}
            className="rounded-2xl border p-5 space-y-2"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
              {site.location} • {site.tradition}
            </div>
            <h2 className="font-display text-lg font-semibold">{site.name}</h2>
            <p className="text-sm leading-relaxed">{site.note}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
