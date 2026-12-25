"use client";

import { useEffect, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { usePreferencesStore } from "@/lib/stores";

const THEME_SWATCHES = {
  light: { label: "Light", swatch: "bg-[#FAF4E8] border-[#D7C4A3]" },
  sepia: { label: "Sepia", swatch: "bg-[#F1E4CD] border-[#C9B086]" },
  dark: { label: "Dark", swatch: "bg-[#0E0D0C] border-[#4A4035]" },
} as const;

export function ReaderControlsSheet() {
  const [open, setOpen] = useState(false);
  const { prefs, setFontSize, setLineSpacing, setTheme } = usePreferencesStore();
  const fontSize = prefs?.fontSize ?? 18;
  const lineSpacing = prefs?.lineSpacing ?? 1.75;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Reading appearance"
        className="btn-outline min-h-11 px-3 py-2 text-xs sm:min-h-12"
      >
        <SlidersHorizontal size={15} />
        <span>Aa · Theme</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Reading settings"
        >
          <div
            className="w-full max-w-lg rounded-t-3xl border-t border-[var(--border)] bg-background px-5 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-3 shadow-2xl sm:rounded-3xl sm:border sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[var(--border)] sm:hidden" aria-hidden="true" />
            <div className="flex items-center justify-between pb-4">
              <h2 className="text-base font-bold">Reading Appearance</h2>
              <button type="button" onClick={() => setOpen(false)} className="btn-icon min-w-11" aria-label="Close appearance sheet">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <p
                  lang="sa"
                  className="serif-hi text-foreground"
                  style={{ fontSize: Math.min(fontSize, 22), lineHeight: lineSpacing }}
                >
                  कर्मण्येवाधिकारस्ते मा फलेषु कदाचन।
                </p>
              </div>

              <div className="space-y-2">
                <span className="label-small block">Paper Theme</span>
                <div className="grid grid-cols-3 gap-2">
                  {(["light", "sepia", "dark"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={prefs?.theme === t}
                      onClick={() => setTheme(t)}
                      className={`flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-semibold transition-all active:scale-95 ${
                        prefs?.theme === t
                          ? "border-saffron bg-saffron/15 text-saffron ring-1 ring-saffron/30"
                          : "border-[var(--border)] bg-[var(--surface)] text-muted hover:text-foreground"
                      }`}
                    >
                      <span className={`h-6 w-6 rounded-full border ${THEME_SWATCHES[t].swatch}`} aria-hidden="true" />
                      <span>{THEME_SWATCHES[t].label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">Font Size</span>
                  <span className="tabular-nums text-muted">{fontSize}px</span>
                </div>
                <input
                  aria-label="Reader font size"
                  type="range"
                  min="15"
                  max="26"
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="h-11 w-full"
                />
              </label>

              <label className="block space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">Line Spacing</span>
                  <span className="tabular-nums text-muted">{lineSpacing}</span>
                </div>
                <input
                  aria-label="Reader line spacing"
                  type="range"
                  min="1.4"
                  max="2.2"
                  step="0.1"
                  value={lineSpacing}
                  onChange={(e) => setLineSpacing(Number(e.target.value))}
                  className="h-11 w-full"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
