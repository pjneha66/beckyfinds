import React from "react";
import { getChapter } from "@/data/bible";
import { WORD_STUDIES } from "@/data/study";

export default function BibleStudyPage() {
  const webPs23 = getChapter("psalms", 23, "WEB");
  const kjvPs23 = getChapter("psalms", 23, "KJV");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Bible Study Tools</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Parallel translations and original Hebrew/Greek word studies.
        </p>
      </div>

      {/* Parallel Translation Comparison */}
      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <h2 className="font-display text-lg font-semibold">Parallel Comparison: Psalm 23 (WEB vs KJV)</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
              World English Bible (WEB)
            </div>
            {webPs23?.verses.map((v) => (
              <p key={v.verse} className="font-reading text-sm">
                <sup className="font-sans text-xs mr-1">{v.verse}</sup>
                {v.text}
              </p>
            ))}
          </div>
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--gp-blue)" }}>
              King James Version (KJV)
            </div>
            {kjvPs23?.verses.map((v) => (
              <p key={v.verse} className="font-reading text-sm">
                <sup className="font-sans text-xs mr-1">{v.verse}</sup>
                {v.text}
              </p>
            ))}
          </div>
        </div>
      </section>

      {/* Original Language Word Study */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">Hebrew &amp; Greek Word Studies</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {WORD_STUDIES.map((w) => (
            <article
              key={w.id}
              className="rounded-2xl border p-5 space-y-2"
              style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                  {w.language} • {w.transliteration}
                </span>
                <span className="font-reading text-lg">{w.original}</span>
              </div>
              <h3 className="font-display text-lg font-semibold">{w.term}</h3>
              <p className="text-sm">{w.meaning}</p>
              <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
                {w.note} • Verses: {w.verses.join(", ")}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
