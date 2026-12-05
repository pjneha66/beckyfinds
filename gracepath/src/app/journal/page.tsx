"use client";

import React, { useState } from "react";
import { Check, Lock, Plus, Trash2 } from "lucide-react";
import { useGraceStore } from "@/stores/useGraceStore";

export default function JournalPage() {
  const entries = useGraceStore((s) => s.journalEntries);
  const addEntry = useGraceStore((s) => s.addJournalEntry);
  const toggleAnswered = useGraceStore((s) => s.toggleJournalAnswered);
  const deleteEntry = useGraceStore((s) => s.deleteJournalEntry);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState("Prayer");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    addEntry({ title: title.trim(), body: body.trim(), tag });
    setTitle("");
    setBody("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Private Prayer Journal</h1>
        <p className="text-xs mt-1 inline-flex items-center gap-1.5" style={{ color: "var(--gp-muted)" }}>
          <Lock className="w-3.5 h-3.5" />
          Stored strictly on your device. Never transmitted to AI or external servers.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border p-5 space-y-3"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title or intention..."
            className="flex-1 min-w-[200px] rounded-xl border px-3 py-2 text-sm min-h-[44px]"
            style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
          />
          <select
            aria-label="Journal tag"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            className="rounded-xl border px-3 py-2 text-sm min-h-[44px]"
            style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
          >
            <option value="Prayer">Prayer</option>
            <option value="Gratitude">Gratitude</option>
            <option value="Reflection">Reflection</option>
            <option value="Family">Family</option>
          </select>
        </div>
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write your prayer, reflection, or gratitude..."
          className="w-full rounded-xl border px-3 py-2 text-sm"
          style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
          style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
        >
          <Plus className="w-4 h-4" /> Save Entry Locally
        </button>
      </form>

      <div className="space-y-3">
        {entries.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--gp-muted)" }}>
            No journal entries yet.
          </p>
        ) : (
          entries.map((entry) => (
            <article
              key={entry.id}
              className="rounded-2xl border p-4 space-y-2"
              style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
                    {entry.tag} • {new Date(entry.createdAt).toLocaleDateString()}
                  </span>
                  <h2 className="font-display text-base font-semibold">{entry.title}</h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleAnswered(entry.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs"
                    style={{
                      borderColor: entry.answered ? "var(--gp-gold)" : "var(--gp-border)",
                      backgroundColor: entry.answered ? "var(--gp-surface-alt)" : "transparent",
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {entry.answered ? "Answered" : "Mark Answered"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEntry(entry.id)}
                    aria-label="Delete entry"
                    className="p-1.5 rounded-lg border"
                    style={{ borderColor: "var(--gp-border)" }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-sm whitespace-pre-line">{entry.body}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
