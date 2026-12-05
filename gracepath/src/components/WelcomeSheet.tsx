"use client";

import React from "react";
import { X } from "lucide-react";
import { useGraceStore } from "@/stores/useGraceStore";
import type { ChristianTradition } from "@/data/types";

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

export default function WelcomeSheet() {
  const onboardingDone = useGraceStore((s) => s.onboardingDone);
  const setOnboardingDone = useGraceStore((s) => s.setOnboardingDone);
  const tradition = useGraceStore((s) => s.tradition);
  const setTradition = useGraceStore((s) => s.setTradition);
  const edition = useGraceStore((s) => s.edition);
  const setEdition = useGraceStore((s) => s.setEdition);

  if (onboardingDone) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 space-y-4 shadow-2xl"
        style={{
          backgroundColor: "var(--gp-surface)",
          borderColor: "var(--gp-gold)",
          paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))",
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="inline-block text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-2"
              style={{ backgroundColor: "var(--gp-surface-alt)", color: "var(--gp-gold)" }}
            >
              Welcome to GracePath
            </span>
            <h2 id="welcome-sheet-title" className="font-display text-xl font-semibold">
              Personalize your spiritual companion
            </h2>
            <p className="text-sm mt-1" style={{ color: "var(--gp-muted)" }}>
              Optional, private, and stored only on your device. You can skip or change this anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnboardingDone(true)}
            aria-label="Skip onboarding"
            className="p-2 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <label className="block text-sm">
            <span className="font-medium block mb-1.5">Christian Tradition</span>
            <select
              value={tradition}
              onChange={(e) => setTradition(e.target.value as ChristianTradition)}
              className="w-full rounded-xl border px-3 py-2.5 text-sm min-h-[44px]"
              style={{
                backgroundColor: "var(--gp-bg)",
                borderColor: "var(--gp-border)",
              }}
            >
              {TRADITIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="font-medium block mb-1.5">Bible Edition</span>
            <select
              value={edition}
              onChange={(e) => setEdition(e.target.value as "WEB" | "KJV")}
              className="w-full rounded-xl border px-3 py-2.5 text-sm min-h-[44px]"
              style={{
                backgroundColor: "var(--gp-bg)",
                borderColor: "var(--gp-border)",
              }}
            >
              <option value="WEB">World English Bible (WEB)</option>
              <option value="KJV">King James Version (KJV)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => setOnboardingDone(true)}
            className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
            style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
          >
            Save &amp; Continue
          </button>
          <button
            type="button"
            onClick={() => setOnboardingDone(true)}
            className="px-4 py-2.5 rounded-xl text-sm font-medium border min-h-[44px]"
            style={{ borderColor: "var(--gp-border)" }}
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
