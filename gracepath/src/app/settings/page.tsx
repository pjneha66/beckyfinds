"use client";

import React, { useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import type { BibleEditionId, ChristianTradition, ThemeMode } from "@/data/types";
import { useGraceStore } from "@/stores/useGraceStore";

const TRADITIONS: ChristianTradition[] = [
  "All Christians",
  "Catholic",
  "Protestant",
  "Eastern Orthodox",
  "Oriental Orthodox",
  "Anglican",
  "Other",
  "Prefer not to specify",
];

export default function SettingsPage() {
  const tradition = useGraceStore((s) => s.tradition);
  const setTradition = useGraceStore((s) => s.setTradition);
  const edition = useGraceStore((s) => s.edition);
  const setEdition = useGraceStore((s) => s.setEdition);
  const theme = useGraceStore((s) => s.theme);
  const setTheme = useGraceStore((s) => s.setTheme);
  const aiWorkerUrl = useGraceStore((s) => s.aiWorkerUrl);
  const setAiWorkerUrl = useGraceStore((s) => s.setAiWorkerUrl);
  const aiConsentGranted = useGraceStore((s) => s.aiConsentGranted);
  const setAiConsentGranted = useGraceStore((s) => s.setAiConsentGranted);
  const exportUserData = useGraceStore((s) => s.exportUserData);
  const importUserData = useGraceStore((s) => s.importUserData);
  const resetAllData = useGraceStore((s) => s.resetAllData);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleExport = () => {
    const json = exportUserData();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gracepath-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Backup downloaded.");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = importUserData(text);
    setStatusMsg(ok ? "Backup restored successfully." : "Invalid backup file.");
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-semibold">Settings</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          All preferences, bookmarks, and notes stay private in your browser storage.
        </p>
      </div>

      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <h2 className="font-display text-lg font-semibold">Reading &amp; Tradition</h2>

        <label className="block text-sm">
          <span className="font-medium block mb-1">Christian Tradition</span>
          <select
            value={tradition}
            onChange={(e) => setTradition(e.target.value as ChristianTradition)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm min-h-[44px]"
            style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
          >
            {TRADITIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="font-medium block mb-1">Default Bible Edition</span>
          <select
            value={edition}
            onChange={(e) => setEdition(e.target.value as BibleEditionId)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm min-h-[44px]"
            style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
          >
            <option value="WEB">World English Bible (WEB)</option>
            <option value="KJV">King James Version (KJV)</option>
          </select>
        </label>

        <div className="text-sm">
          <span className="font-medium block mb-1.5">Theme</span>
          <div className="flex gap-2">
            {(["light", "sepia", "dark"] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className="px-4 py-2 rounded-xl border text-sm capitalize min-h-[40px]"
                style={{
                  backgroundColor: theme === mode ? "var(--gp-blue)" : "var(--gp-bg)",
                  color: theme === mode ? "#FFF9F0" : "var(--gp-text)",
                  borderColor: theme === mode ? "var(--gp-blue)" : "var(--gp-border)",
                }}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <h2 className="font-display text-lg font-semibold">AI Bible Guide (Cloudflare Workers AI)</h2>
        <label className="block text-sm">
          <span className="font-medium block mb-1">Worker Endpoint URL</span>
          <input
            type="url"
            value={aiWorkerUrl}
            onChange={(e) => setAiWorkerUrl(e.target.value)}
            className="w-full rounded-xl border px-3 py-2.5 text-sm min-h-[44px]"
            style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
          />
        </label>
        <label className="flex items-center gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={aiConsentGranted}
            onChange={(e) => setAiConsentGranted(e.target.checked)}
            className="w-4 h-4"
          />
          <span>Allow sending Bible Guide questions to this Cloudflare Worker</span>
        </label>
      </section>

      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <h2 className="font-display text-lg font-semibold">Backup &amp; Privacy</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm min-h-[44px]"
            style={{ borderColor: "var(--gp-border)" }}
          >
            <Download className="w-4 h-4" /> Export JSON
          </button>

          <label
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm min-h-[44px] cursor-pointer"
            style={{ borderColor: "var(--gp-border)" }}
          >
            <Upload className="w-4 h-4" /> Import JSON
            <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
          </label>

          <button
            type="button"
            onClick={() => {
              resetAllData();
              setStatusMsg("All local data reset.");
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm min-h-[44px]"
            style={{ borderColor: "var(--gp-wine)", color: "var(--gp-wine)" }}
          >
            <RotateCcw className="w-4 h-4" /> Reset Local Data
          </button>
        </div>
        {statusMsg && <p className="text-xs font-medium">{statusMsg}</p>}
      </section>
    </div>
  );
}
