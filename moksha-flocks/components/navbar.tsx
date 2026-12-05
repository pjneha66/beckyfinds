"use client";

import { Search, Settings, Sun, Moon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { LocalLink, useLocale } from "@/lib/navigation";
import { usePreferencesStore } from "@/lib/stores";
import { LANGUAGES, type AppLanguage } from "@/lib/content";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const { prefs, setTheme, setInterfaceLanguage } = usePreferencesStore();
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-1 px-2.5 py-1.5 min-[375px]:flex-nowrap sm:px-4">
        <LocalLink href="/" className="flex min-h-12 shrink-0 items-center gap-1.5 font-bold tracking-tight">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-saffron/15 ring-1 ring-saffron/30">
            <img src="/logo.svg" alt="" width="20" height="20" />
          </span>
          <span className="text-base whitespace-nowrap sm:text-lg">
            Moksha <span className="text-saffron">Flocks</span>
          </span>
        </LocalLink>
        <div className="flex shrink-0 items-center">
          <select
            aria-label="Interface language"
            value={locale}
            className="min-h-12 rounded-xl border border-[var(--border)] bg-transparent px-1.5 text-xs font-semibold tracking-wide"
            onChange={(event) => {
              const language = event.target.value as AppLanguage;
              setInterfaceLanguage(language);
              const nextPath = pathname.replace(/^\/[^/]+/, `/${language}`);
              router.push(`${nextPath}${window.location.search}${window.location.hash}`);
            }}
          >
            {LANGUAGES.map(({ code }) => (
              <option key={code} value={code}>
                {code.toUpperCase()}
              </option>
            ))}
          </select>
          <button
            className="btn-icon"
            aria-label="Toggle theme"
            onClick={() => setTheme(prefs?.theme === "dark" ? "light" : "dark")}
          >
            {prefs?.theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <LocalLink className="btn-icon" aria-label="Search" href="/search">
            <Search size={18} />
          </LocalLink>
          <LocalLink className="btn-icon" aria-label="Settings" href="/settings">
            <Settings size={18} />
          </LocalLink>
        </div>
      </div>
    </header>
  );
}
