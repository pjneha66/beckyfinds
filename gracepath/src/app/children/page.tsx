"use client";

import React from "react";
import { Volume2 } from "lucide-react";
import { CHILDRENS_STORIES } from "@/data/learning";
import { speakText } from "@/lib/tts";

export default function ChildrenPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Children&apos;s Bible Stories</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Gentle, age-appropriate retellings with read-aloud narration. No tracking or child data collection.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {CHILDRENS_STORIES.map((s) => (
          <article
            key={s.id}
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                {s.age} • {s.reference}
              </span>
              <button
                type="button"
                onClick={() => speakText(`${s.title}. ${s.story}`, { rate: 0.92 })}
                className="p-2 rounded-lg"
                style={{ backgroundColor: "var(--gp-surface-alt)" }}
                aria-label={`Read aloud ${s.title}`}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display text-lg font-semibold">{s.title}</h2>
            <p className="font-reading text-base leading-relaxed">{s.story}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
