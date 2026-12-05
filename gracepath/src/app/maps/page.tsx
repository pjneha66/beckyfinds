"use client";

import React, { useState } from "react";
import { MapPin } from "lucide-react";
import { BIBLICAL_LOCATIONS } from "@/data/study";

export default function MapsPage() {
  const [selected, setSelected] = useState(BIBLICAL_LOCATIONS[0]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Biblical Lands Map</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Interactive offline schematic map of key biblical regions and cities.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3 items-start">
        <div
          className="md:col-span-2 rounded-2xl border p-3"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <svg viewBox="0 0 100 100" className="w-full h-72 sm:h-96 rounded-xl" style={{ backgroundColor: "var(--gp-surface-alt)" }}>
            {/* Stylized Mediterranean coastline */}
            <path d="M0,0 H45 Q42,40 46,78 L0,90 Z" fill="rgba(36, 59, 83, 0.16)" />
            <text x="12" y="52" fontSize="3.5" fill="var(--gp-muted)">Mediterranean Sea</text>
            {/* Route line */}
            <path d="M52,68 L50,38 L64,16 L14,20" fill="none" stroke="#B89A60" strokeWidth="0.7" strokeDasharray="2 1.5" />

            {BIBLICAL_LOCATIONS.map((loc) => {
              const active = selected.id === loc.id;
              return (
                <g
                  key={loc.id}
                  onClick={() => setSelected(loc)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={loc.x}
                    cy={loc.y}
                    r={active ? 3.2 : 2.3}
                    fill={active ? "#722F37" : "#243B53"}
                    stroke="#FFF9F0"
                    strokeWidth="0.7"
                  />
                  <text x={loc.x + 3.5} y={loc.y + 1.2} fontSize="3.5" fill="var(--gp-text)" fontWeight={active ? "bold" : "normal"}>
                    {loc.name}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <aside
          className="rounded-2xl border p-5 space-y-3"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
            <MapPin className="w-4 h-4" /> {selected.region}
          </div>
          <h2 className="font-display text-xl font-semibold">{selected.name}</h2>
          <p className="text-sm leading-relaxed">{selected.note}</p>
          <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
            Key References: {selected.verses}
          </div>
        </aside>
      </div>
    </div>
  );
}
