"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, Sparkles, X } from "lucide-react";
import { LANGUAGES, type AppLanguage } from "@/lib/content";
import { usePreferencesStore } from "@/lib/stores";
import { useLocale } from "@/lib/navigation";

export function WelcomeSheet() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { prefs, setInterfaceLanguage, setTheme } = usePreferencesStore();

  useEffect(() => {
    try {
      if (!localStorage.getItem("moksha-welcome-done")) {
        const w = window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
        if (w.requestIdleCallback) {
          const id = w.requestIdleCallback(() => setOpen(true), { timeout: 1200 });
          return () => w.cancelIdleCallback?.(id);
        }
        const id = window.setTimeout(() => setOpen(true), 400);
        return () => window.clearTimeout(id);
      }
    } catch {
      // ignore storage unavailability
    }
  }, []);

  function dismiss() {
    setOpen(false);
    try {
      localStorage.setItem("moksha-welcome-done", "1");
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;

  const THEME_SWATCHES = {
    light: { label: "Light", swatch: "bg-[#FAF4E8] border-[#D7C4A3]" },
    sepia: { label: "Sepia", swatch: "bg-[#F1E4CD] border-[#C9B086]" },
    dark: { label: "Dark", swatch: "bg-[#0E0D0C] border-[#4A4035]" },
  } as const;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Moksha Flocks"
    >
      <div className="w-full max-w-md space-y-5 rounded-t-3xl border-t border-[var(--border)] bg-background px-5 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-3 shadow-2xl sm:rounded-3xl sm:border sm:p-6">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-[var(--border)] sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between">
          <span className="pill-badge">
            <Sparkles size={13} /> Step {step + 1} of 3
          </span>
          <button type="button" onClick={dismiss} className="btn-outline min-h-11 px-3 py-1.5 text-xs">
            Skip <X size={14} />
          </button>
        </div>

        {step === 0 && (
          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight">Namaste · Welcome to Moksha Flocks</h2>
            <p className="text-sm leading-relaxed text-muted">
              A quiet sanctuary for daily Gita shlokas, full-chapter public-domain ebooks, Ram Naam Jaap, and Vedic reflection—crafted to work offline on your phone.
            </p>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight">Choose Your Language</h2>
            <p className="text-sm text-muted">Select your preferred interface language.</p>
            <div className="grid grid-cols-2 gap-2.5">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setInterfaceLanguage(lang.code as AppLanguage);
                    const nextPath = pathname.replace(/^\/[^/]+/, `/${lang.code}`);
                    router.push(nextPath);
                  }}
                  className={`min-h-14 rounded-2xl border px-3 text-sm font-semibold transition-all active:scale-[0.98] ${
                    locale === lang.code
                      ? "border-saffron bg-saffron/15 text-saffron"
                      : "border-[var(--border)] bg-[var(--surface)] text-foreground hover:border-saffron/50"
                  }`}
                >
                  {lang.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <h2 className="text-xl font-bold tracking-tight">Choose Reading Paper</h2>
            <p className="text-sm text-muted">Pick the theme that feels easiest on your eyes.</p>
            <div className="grid grid-cols-3 gap-2.5">
              {(["light", "sepia", "dark"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  aria-pressed={prefs?.theme === t}
                  className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition-all active:scale-[0.98] ${
                    prefs?.theme === t
                      ? "border-saffron bg-saffron/15 text-saffron ring-1 ring-saffron/30"
                      : "border-[var(--border)] bg-[var(--surface)] text-foreground hover:border-saffron/50"
                  }`}
                >
                  <span className={`h-7 w-7 rounded-full border ${THEME_SWATCHES[t].swatch}`} aria-hidden="true" />
                  <span>{THEME_SWATCHES[t].label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex gap-1.5" aria-hidden="true">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${idx === step ? "w-6 bg-saffron" : "w-2 bg-[var(--border)]"}`}
              />
            ))}
          </div>
          {step < 2 ? (
            <button type="button" onClick={() => setStep(step + 1)} className="btn-primary px-6">
              Next <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" onClick={dismiss} className="btn-primary px-6">
              Begin Practice <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
