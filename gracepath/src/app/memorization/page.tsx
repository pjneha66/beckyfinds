"use client";

import React, { useState } from "react";
import { CheckCircle2, Eye, Volume2 } from "lucide-react";
import { MEMORIZATION_CARDS } from "@/data/learning";
import { useGraceStore } from "@/stores/useGraceStore";
import { speakText } from "@/lib/tts";

export default function MemorizationPage() {
  const mastered = useGraceStore((s) => s.memorizationMastered);
  const toggleMemorized = useGraceStore((s) => s.toggleMemorized);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Scripture Memorization</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Mastered: {mastered.length} of {MEMORIZATION_CARDS.length} verses
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {MEMORIZATION_CARDS.map((card) => {
          const isShown = Boolean(revealed[card.id]);
          const isMastered = mastered.includes(card.id);
          const maskedText = card.text.replace(
            new RegExp(`\\b${card.blankWord}\\b`, "i"),
            "________"
          );

          return (
            <article
              key={card.id}
              className="rounded-2xl border p-5 space-y-3"
              style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                  {card.reference} ({card.edition})
                </span>
                <button
                  type="button"
                  onClick={() => speakText(`${card.reference}. ${card.text}`)}
                  className="p-2 rounded-lg"
                  style={{ backgroundColor: "var(--gp-surface-alt)" }}
                  aria-label={`Listen to ${card.reference}`}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              <p className="font-reading text-base leading-relaxed">
                {isShown ? card.text : maskedText}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRevealed((r) => ({ ...r, [card.id]: !isShown }))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium min-h-[36px]"
                  style={{ borderColor: "var(--gp-border)" }}
                >
                  <Eye className="w-3.5 h-3.5" /> {isShown ? "Hide Word" : "Reveal Word"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleMemorized(card.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium min-h-[36px]"
                  style={{
                    backgroundColor: isMastered ? "var(--gp-blue)" : "transparent",
                    color: isMastered ? "#FFF9F0" : "var(--gp-text)",
                    borderColor: isMastered ? "var(--gp-blue)" : "var(--gp-border)",
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isMastered ? "Mastered" : "Mark Mastered"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
