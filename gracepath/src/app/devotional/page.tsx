"use client";

import React, { useState } from "react";
import { Sparkles, Volume2 } from "lucide-react";
import { DAILY_DEVOTIONALS } from "@/data/devotionals";
import { useGraceStore } from "@/stores/useGraceStore";
import { speakText } from "@/lib/tts";

export default function DevotionalPage() {
  const tradition = useGraceStore((s) => s.tradition);
  const edition = useGraceStore((s) => s.edition);
  const aiWorkerUrl = useGraceStore((s) => s.aiWorkerUrl);
  const aiConsentGranted = useGraceStore((s) => s.aiConsentGranted);
  const setAiConsentGranted = useGraceStore((s) => s.setAiConsentGranted);
  const setAudio = useGraceStore((s) => s.setAudio);

  const [aiReflection, setAiReflection] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateAiDevotional = async () => {
    const dev = DAILY_DEVOTIONALS[0];
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${aiWorkerUrl.replace(/\/$/, "")}/api/devotional`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: dev.reference,
          text: dev.verseText,
          edition,
          tradition,
          language: "English",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Workers AI devotional failed.");
      setAiReflection(data.reflection);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate devotional.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Daily Devotionals</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Scripture-centered reflections, practical steps, and prayers.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {DAILY_DEVOTIONALS.map((d) => (
          <article
            key={d.id}
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                {d.category} • {d.reference}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAudio({ title: d.title, subtitle: d.reference, isPlaying: true });
                  speakText(`${d.title}. ${d.verseText}. ${d.reflection}`, {
                    onEnd: () => setAudio({ isPlaying: false }),
                  });
                }}
                className="p-2 rounded-lg"
                style={{ backgroundColor: "var(--gp-surface-alt)" }}
                aria-label={`Listen to ${d.title}`}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display text-lg font-semibold">{d.title}</h2>
            <blockquote className="font-reading text-sm italic border-l-2 pl-3" style={{ borderColor: "var(--gp-gold)" }}>
              “{d.verseText}” ({d.edition})
            </blockquote>
            <p className="text-sm leading-relaxed">{d.reflection}</p>
            <div className="p-3 rounded-xl text-xs" style={{ backgroundColor: "var(--gp-surface-alt)" }}>
              <strong>Application:</strong> {d.application}
            </div>
            <p className="text-xs italic" style={{ color: "var(--gp-muted)" }}>
              Prayer: {d.prayer}
            </p>
          </article>
        ))}
      </div>

      <section
        className="rounded-2xl border p-5 space-y-3"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-gold)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5" style={{ color: "var(--gp-gold)" }} />
            <h2 className="font-display text-lg font-semibold">AI Reflection (Workers AI)</h2>
          </div>
          {!aiConsentGranted ? (
            <button
              type="button"
              onClick={() => setAiConsentGranted(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold"
              style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
            >
              Enable Workers AI
            </button>
          ) : (
            <button
              type="button"
              onClick={generateAiDevotional}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold"
              style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
            >
              {loading ? "Generating..." : "Generate Fresh Reflection"}
            </button>
          )}
        </div>
        {error && <p className="text-xs" style={{ color: "var(--gp-wine)" }}>{error}</p>}
        {aiReflection && (
          <div className="rounded-xl p-4 text-sm leading-relaxed whitespace-pre-line" style={{ backgroundColor: "var(--gp-bg)" }}>
            {aiReflection}
          </div>
        )}
      </section>
    </div>
  );
}
