"use client";

import { useEffect, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { usePreferencesStore } from "@/lib/stores";

export function ReaderControlsSheet() {
  const [open, setOpen] = useState(false);
  const { prefs, setFontSize, setLineSpacing, setTheme } = usePreferencesStore();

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
        className="btn-outline min-h-12 px-3 text-xs"
      >
        <SlidersHorizontal size={15} />
        <span>Aa · Theme</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Reading settings"
        >
          <div
            className="w-full max-w-lg rounded-t-3xl border-t border-[var(--border)] bg-background p-5 pb-8 shadow-2xl safe-area"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-[var(--border)]" />
            <div className="flex items-center justify-between pb-4">
              <h2 className="text-base font-bold">Reading Appearance</h2>
              <button type="button" onClick={() => setOpen(false)} className="btn-icon" aria-label="Close appearance sheet">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <span className="label-small block">Paper Theme</span>
                <div className="grid grid-cols-3 gap-2">
                  {(["light", "sepia", "dark"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTheme(t)}
                      className={`min-h-12 rounded-xl border text-sm font-semibold capitalize transition-all ${
                        prefs?.theme === t
                          ? "border-saffron bg-saffron/15 text-saffron"
                          : "border-[var(--border)] text-muted hover:text-foreground"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">Font Size</span>
                  <span className="tabular-nums text-muted">{prefs?.fontSize ?? 18}px</span>
                </div>
                <input
                  aria-label="Reader font size"
                  type="range"
                  min="15"
                  max="26"
                  value={prefs?.fontSize ?? 18}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="h-11 w-full accent-saffron"
                />
              </label>

              <label className="block space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">Line Spacing</span>
                  <span className="tabular-nums text-muted">{prefs?.lineSpacing ?? 1.75}</span>
                </div>
                <input
                  aria-label="Reader line spacing"
                  type="range"
                  min="1.4"
                  max="2.2"
                  step="0.1"
                  value={prefs?.lineSpacing ?? 1.75}
                  onChange={(e) => setLineSpacing(Number(e.target.value))}
                  className="h-11 w-full accent-saffron"
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
