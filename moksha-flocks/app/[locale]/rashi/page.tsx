import { DailyRashi } from "@/components/daily-rashi";
import { LocalLink } from "@/lib/navigation";

export default function RashiPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:py-6">
      <div className="flex items-center justify-between gap-2">
        <LocalLink href="/explore" className="inline-flex min-h-11 items-center text-sm font-medium text-saffron hover:underline">
          ← Explore
        </LocalLink>
      </div>
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Daily Rashi (Rashifal)</h1>
        <p className="text-sm text-muted">
          Daily Vedic moon-sign reflection, ruling Graha, and recommended mantra—updated each calendar day.
        </p>
      </header>
      <DailyRashi />
    </div>
  );
}
