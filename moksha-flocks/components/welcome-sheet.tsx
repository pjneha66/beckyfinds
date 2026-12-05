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

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Moksha Flocks"
    >
      <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-background p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <span className="pill-badge">
            <Sparkles size={13} /> Step {step + 1} of 3
          </span>
          <button type="button" onClick={dismiss} className="btn-outline min-h-10 px-3 text-xs">
            Skip <X size={14} />
          </button>
        </div>

        {step === 0 && (
          <div className="space-y-2">
            <h2 className="text-xl font-bold">Namaste · Welcome to Moksha Flocks</h2>
            <p className="text-sm leading-relaxed text-muted">
              A quiet sanctuary for daily Gita shlokas, full-chapter public-domain ebooks, Ram Naam Jaap, and Vedic reflection—crafted to work offline on your phone.
            </p>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h2 className="text-xl font-bold">Choose Your Language</h2>
            <p className="text-sm text-muted">Select your preferred interface language.</p>
            <div className="grid grid-cols-2 gap-2">
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setInterfaceLanguage(lang.code as AppLanguage);
                    const nextPath = pathname.replace(/^\/[^/]+/, `/${lang.code}`);
                    router.push(nextPath);
                  }}
                  className={`min-h-12 rounded-xl border px-3 text-sm font-semibold transition-colors ${
                    locale === lang.code
                      ? "border-saffron bg-saffron/15 text-saffron"
                      : "border-[var(--border)] text-foreground hover:border-saffron/50"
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
            <h2 className="text-xl font-bold">Choose Reading Paper</h2>
            <p className="text-sm text-muted">Pick the theme that feels easiest on your eyes.</p>
            <div className="grid grid-cols-3 gap-2">
              {(["light", "sepia", "dark"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={`min-h-12 rounded-xl border text-sm font-semibold capitalize transition-colors ${
                    prefs?.theme === t
                      ? "border-saffron bg-saffron/15 text-saffron"
                      : "border-[var(--border)] text-foreground hover:border-saffron/50"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${idx === step ? "w-6 bg-saffron" : "w-2 bg-[var(--border)]"}`}
              />
            ))}
          </div>
          {step < 2 ? (
            <button type="button" onClick={() => setStep(step + 1)} className="btn-primary">
              Next <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" onClick={dismiss} className="btn-primary">
              Begin Practice <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
