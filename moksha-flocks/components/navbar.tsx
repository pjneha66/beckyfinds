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
    <header className="sticky top-0 z-40 border-b border-white/20 bg-background dark:bg-dark-bg">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 px-3 py-1">
        <LocalLink href="/" className="flex min-h-11 items-center gap-2 font-bold">
          <img src="/logo.svg" alt="" width="32" height="32" />
          <span>Moksha <span className="text-saffron">Flocks</span></span>
        </LocalLink>
        <div className="flex items-center">
          <select aria-label="Interface language" value={locale} className="min-h-11 min-w-11 bg-transparent text-sm"
            onChange={(event) => {
              const language = event.target.value as AppLanguage;
              setInterfaceLanguage(language);
              const nextPath = pathname.replace(/^\/[^/]+/, `/${language}`);
              router.push(`${nextPath}${window.location.search}${window.location.hash}`);
            }}>
            {LANGUAGES.map(({ code }) => <option key={code} value={code}>{code.toUpperCase()}</option>)}
          </select>
          <button className="btn-icon" aria-label="Toggle theme" onClick={() => setTheme(prefs?.theme === "dark" ? "light" : "dark")}>
            {prefs?.theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <LocalLink className="btn-icon" aria-label="Search" href="/search"><Search size={18} /></LocalLink>
          <LocalLink className="btn-icon" aria-label="Settings" href="/settings"><Settings size={18} /></LocalLink>
        </div>
      </div>
    </header>
  );
}
