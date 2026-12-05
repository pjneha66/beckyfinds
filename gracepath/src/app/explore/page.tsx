"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookMarked,
  BookOpen,
  Calendar,
  Compass,
  Feather,
  Flame,
  Heart,
  History,
  Languages,
  MapPin,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";
import { TOPIC_GUIDES } from "@/data/devotionals";
import { retrieveContextVerses, searchGracePath } from "@/lib/search";
import { useGraceStore } from "@/stores/useGraceStore";

interface AiResponse {
  answer: string;
  model: string;
  citations: string[];
  disclaimer: string;
}

export default function ExplorePage() {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchGracePath(query), [query]);

  const tradition = useGraceStore((s) => s.tradition);
  const edition = useGraceStore((s) => s.edition);
  const aiWorkerUrl = useGraceStore((s) => s.aiWorkerUrl);
  const aiConsentGranted = useGraceStore((s) => s.aiConsentGranted);
  const setAiConsentGranted = useGraceStore((s) => s.setAiConsentGranted);

  const [aiQuestion, setAiQuestion] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiReply, setAiReply] = useState<AiResponse | null>(null);

  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiQuestion.trim();
    if (!q || !aiConsentGranted) return;

    setAiLoading(true);
    setAiError(null);
    try {
      const contextVerses = retrieveContextVerses(q, 5);
      const endpoint = `${aiWorkerUrl.replace(/\/$/, "")}/api/bible-guide`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          tradition,
          edition,
          language: "English",
          contextVerses,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Workers AI request failed.");
      }
      setAiReply(data as AiResponse);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Could not reach AI Bible Guide.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Explore</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Search local scripture &amp; prayers, explore life topics, or ask the AI Bible Guide.
        </p>
      </div>

      {/* Offline MiniSearch */}
      <section
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <label className="block relative">
          <span className="sr-only">Search verses, prayers, and topics</span>
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: "var(--gp-muted)" }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search verses, prayers, topics..."
            className="w-full rounded-xl border pl-10 pr-4 py-2.5 text-sm min-h-[44px]"
            style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
          />
        </label>

        {query.trim() && (
          <div className="space-y-2 pt-1">
            {results.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
                No local matches found for “{query}”. Try another keyword or ask the AI Bible Guide below.
              </p>
            ) : (
              results.map((r) => (
                <Link
                  key={r.id}
                  href={r.href}
                  className="block rounded-xl border p-3 hover:opacity-90"
                  style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{r.title}</span>
                    <span className="text-[11px] uppercase" style={{ color: "var(--gp-gold)" }}>
                      {r.kind}
                    </span>
                  </div>
                  <div className="text-xs mt-0.5" style={{ color: "var(--gp-muted)" }}>
                    {r.subtitle}
                  </div>
                  <p className="text-xs mt-1 line-clamp-2">{r.body}</p>
                </Link>
              ))
            )}
          </div>
        )}
      </section>

      {/* AI Bible Guide (Cloudflare Workers AI) */}
      <section
        id="ai-guide"
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-gold)" }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--gp-gold)" }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Optional AI Bible Guide (Cloudflare Workers AI)
            </span>
            <h2 className="font-display text-xl font-semibold mt-0.5">
              Scripture-grounded study assistant
            </h2>
          </div>
        </div>

        {!aiConsentGranted ? (
          <div
            className="rounded-xl p-4 space-y-3 text-sm"
            style={{ backgroundColor: "var(--gp-surface-alt)" }}
          >
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--gp-blue)" }} />
              <div className="space-y-1 text-xs leading-relaxed">
                <p>
                  <strong>Privacy &amp; Consent:</strong> GracePath works 100% offline without AI.
                  If you enable the AI Bible Guide, only the question you type and matching public
                  scripture passages are sent to the AI Bible Guide service. Personal journals and
                  notes are never sent.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAiConsentGranted(true)}
              className="px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]"
              style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
            >
              Enable AI Bible Guide
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <form onSubmit={handleAskAi} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask a scripture question..."
                className="flex-1 rounded-xl border px-3.5 py-2.5 text-sm min-h-[44px]"
                style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
              />
              <button
                type="submit"
                disabled={aiLoading || !aiQuestion.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold min-h-[44px] disabled:opacity-60"
                style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
              >
                <Send className="w-4 h-4" />
                {aiLoading ? "Asking..." : "Ask Guide"}
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {[
                "What does Psalm 23 teach about comfort?",
                "How does Jesus describe peacemakers in Matthew 5?",
                "What does Romans 8 say about God's love?",
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setAiQuestion(sample)}
                  className="text-xs px-2.5 py-1 rounded-full border"
                  style={{ borderColor: "var(--gp-border)" }}
                >
                  {sample}
                </button>
              ))}
            </div>

            {aiError && (
              <p className="text-xs" style={{ color: "var(--gp-wine)" }}>
                {aiError}
              </p>
            )}

            {aiReply && (
              <div
                className="rounded-xl border p-4 space-y-2.5"
                style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
              >
                <p className="text-sm leading-relaxed whitespace-pre-line">{aiReply.answer}</p>
                {aiReply.citations?.length > 0 && (
                  <div className="text-xs" style={{ color: "var(--gp-gold)" }}>
                    <strong>Context Passages:</strong> {aiReply.citations.join(", ")}
                  </div>
                )}
                <div className="text-[11px]" style={{ color: "var(--gp-muted)" }}>
                  Model: {aiReply.model} • {aiReply.disclaimer}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* All GracePath Modules */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">All GracePath Modules</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {[
            { href: "/reading-plans", label: "Reading Plans", Icon: BookMarked, accent: "#243B53" },
            { href: "/devotional", label: "Daily Devotionals", Icon: Sun, accent: "#8C6B2F" },
            { href: "/calendar", label: "Christian Calendar", Icon: Calendar, accent: "#722F37" },
            { href: "/journal", label: "Prayer Journal", Icon: Feather, accent: "#2F6B4F" },
            { href: "/meditation", label: "Meditation & Lectio", Icon: Flame, accent: "#8C6B2F" },
            { href: "/memorization", label: "Memorization", Icon: Sparkles, accent: "#243B53" },
            { href: "/routine", label: "Spiritual Routine", Icon: Heart, accent: "#722F37" },
            { href: "/share", label: "Verse Share Studio", Icon: Share2, accent: "#2F6B4F" },
            { href: "/jesus", label: "Life of Jesus", Icon: Sun, accent: "#722F37" },
            { href: "/characters", label: "Biblical Characters", Icon: Users, accent: "#243B53" },
            { href: "/timeline", label: "Bible Timeline", Icon: History, accent: "#8C6B2F" },
            { href: "/maps", label: "Biblical Lands Map", Icon: MapPin, accent: "#2F6B4F" },
            { href: "/bible-study", label: "Study & Languages", Icon: Languages, accent: "#243B53" },
            { href: "/children", label: "Children's Bible", Icon: BookOpen, accent: "#8C6B2F" },
            { href: "/quiz", label: "Bible Quiz", Icon: Award, accent: "#722F37" },
            { href: "/saints", label: "Saints & History", Icon: Compass, accent: "#2F6B4F" },
            { href: "/pilgrimage", label: "Pilgrimage Sites", Icon: MapPin, accent: "#8C6B2F" },
          ].map(({ href, label, Icon, accent }) => (
            <Link
              key={href}
              href={href}
              className="rounded-xl border px-3 py-3 text-xs sm:text-sm font-medium hover:opacity-90 flex items-center gap-2.5 min-h-[48px]"
              style={{
                backgroundColor: "var(--gp-surface)",
                borderColor: "var(--gp-border)",
                borderLeftWidth: "3px",
                borderLeftColor: accent,
              }}
            >
              <Icon className="w-4 h-4 shrink-0" style={{ color: accent }} />
              <span className="truncate">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* What does the Bible say? */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold flex items-center gap-2">
          <BookOpen className="w-5 h-5" style={{ color: "var(--gp-gold)" }} />
          What Does the Bible Say?
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {TOPIC_GUIDES.map((t) => (
            <article
              key={t.id}
              className="rounded-2xl border p-4 space-y-2.5"
              style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
            >
              <h3 className="font-display text-base font-semibold">{t.topic}</h3>
              <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
                {t.summary}
              </p>
              <div className="space-y-1.5">
                {t.passages.map((p) => (
                  <div
                    key={p.reference}
                    className="p-2.5 rounded-xl text-xs"
                    style={{ backgroundColor: "var(--gp-surface-alt)" }}
                  >
                    <div className="font-semibold mb-0.5">{p.reference}</div>
                    <div className="font-reading">“{p.text}”</div>
                  </div>
                ))}
              </div>
              <p className="text-xs leading-relaxed">{t.reflection}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
