import { DailyRashi } from "@/components/daily-rashi";
import { LocalLink } from "@/lib/navigation";

export default function RashiPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 py-3.5 sm:space-y-6 sm:px-6 sm:py-6">
      <div className="flex items-center justify-between gap-2">
        <LocalLink href="/explore" className="inline-flex min-h-11 items-center text-sm font-medium text-saffron hover:underline">
          ← Explore
        </LocalLink>
      </div>
      <header className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Daily Rashi (Rashifal)</h1>
        <p className="text-xs text-muted sm:text-sm">
          Daily Vedic moon-sign reflection, ruling Graha, and recommended mantra—updated each calendar day.
        </p>
      </header>
      <DailyRashi />
    </div>
  );
}
