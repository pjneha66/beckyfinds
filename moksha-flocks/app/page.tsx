import Link from "next/link";

const LOCALE_CARDS = [
  { href: "/en/", label: "English", sub: "Default interface", primary: true },
  { href: "/hi/", label: "हिन्दी", sub: "Hindi", primary: false },
  { href: "/sa/", label: "संस्कृतम्", sub: "Sanskrit", primary: false },
  { href: "/mr/", label: "मराठी", sub: "Marathi", primary: false },
];

export default function Index() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center gap-6 px-4 py-8 safe-area">
      <div className="space-y-3 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-saffron/15 ring-1 ring-saffron/30 shadow-lg">
          <img src="/logo.svg" alt="" width="36" height="36" />
        </span>
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">
            Moksha <span className="text-saffron">Flocks</span>
          </h1>
          <p className="text-sm text-muted">Ancient Wisdom. Eternal Peace.</p>
          <p lang="hi" className="serif-hi text-base text-saffron">भक्ति से मोक्ष तक</p>
        </div>
      </div>

      <nav aria-label="Choose your language" className="grid grid-cols-2 gap-3">
        {LOCALE_CARDS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex min-h-16 flex-col items-center justify-center rounded-2xl px-4 py-3 text-center transition-all active:scale-[0.98] ${
              item.primary
                ? "bg-amber-700 font-semibold text-white shadow-md hover:bg-amber-800"
                : "border border-[var(--border)] bg-[var(--surface)] font-semibold hover:border-saffron/60 hover:bg-saffron/5"
            }`}
          >
            <span className="text-base">{item.label}</span>
            <span className={`text-[11px] ${item.primary ? "text-amber-100" : "text-muted"}`}>{item.sub}</span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
