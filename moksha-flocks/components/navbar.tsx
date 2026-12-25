"use client";

import { ChevronDown, Search, Settings, Sun, Moon } from "lucide-react";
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
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-background/90 backdrop-blur-md safe-top">
      <div className="mx-auto flex h-14 max-w-6xl flex-nowrap items-center justify-between gap-2 px-2.5 sm:h-16 sm:px-4">
        <LocalLink href="/" className="flex min-h-12 shrink-0 items-center gap-1.5 font-bold tracking-tight">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-saffron/15 ring-1 ring-saffron/30 min-[360px]:h-8 min-[360px]:w-8">
            <img src="/logo.svg" alt="" width="20" height="20" />
          </span>
          <span className="whitespace-nowrap text-sm leading-none min-[360px]:text-[15px] sm:text-lg">
            Moksha <span className="sr-only text-saffron min-[360px]:not-sr-only">Flocks</span>
          </span>
        </LocalLink>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <div className="relative flex items-center">
            <select
              aria-label="Interface language"
              value={locale}
              className="min-h-11 appearance-none rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-2 pr-6 text-xs font-semibold tracking-wide transition-colors hover:border-saffron/50 focus:border-saffron focus:outline-none sm:min-h-12 sm:pl-2.5 sm:pr-7"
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
            <ChevronDown size={13} className="pointer-events-none absolute right-1.5 text-muted sm:right-2" aria-hidden="true" />
          </div>
          <button
            className="btn-icon min-w-10 min-[360px]:min-w-11 sm:min-w-12"
            aria-label="Toggle theme"
            onClick={() => setTheme(prefs?.theme === "dark" ? "light" : "dark")}
          >
            {prefs?.theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <LocalLink className="btn-icon min-w-10 min-[360px]:min-w-11 sm:min-w-12" aria-label="Search" href="/search">
            <Search size={18} />
          </LocalLink>
          <LocalLink className="btn-icon min-w-10 min-[360px]:min-w-11 sm:min-w-12" aria-label="Settings" href="/settings">
            <Settings size={18} />
          </LocalLink>
        </div>
      </div>
    </header>
  );
}
