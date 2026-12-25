"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Download, Trash2 } from "lucide-react";
import { usePreferencesStore } from "@/lib/stores";
import { LANGUAGES, type AppLanguage } from "@/lib/content";
import { db, type Bookmark } from "@/lib/db";
import { LocalLink } from "@/lib/navigation";
import { readingPath } from "@/lib/reading-path";

const THEME_OPTIONS = [
  { id: "light", label: "Light", swatch: "bg-[#FAF4E8] border-[#D7C4A3]" },
  { id: "sepia", label: "Sepia", swatch: "bg-[#F1E4CD] border-[#C9B086]" },
  { id: "dark", label: "Dark", swatch: "bg-[#0E0D0C] border-[#4A4035]" },
] as const;

export default function SettingsPage() {
  const { prefs, setTheme, setTtsRate, setTranslationLanguage } = usePreferencesStore();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [status, setStatus] = useState("");
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    void db.bookmarks.toArray().then(setBookmarks).catch(() => setStatus("Local bookmarks are unavailable."));
  }, []);

  async function exportData() {
    try {
      const entries = await Promise.all(db.tables.map(async (table) => [table.name, await table.toArray()]));
      const blob = new Blob([JSON.stringify({ preferences: prefs, data: Object.fromEntries(entries) }, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "moksha-flocks-data.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Data exported.");
    } catch { setStatus("Unable to export data."); }
  }

  async function clearData() {
    try {
      await db.transaction("rw", db.tables, async () => {
        await Promise.all(db.tables.map((table) => table.clear()));
      });
      usePreferencesStore.persist.clearStorage();
      setBookmarks([]);
      setConfirm(false);
      setStatus("Local activity and saved preferences deleted. Reloading…");
      location.reload();
    } catch { setStatus("Unable to clear data."); }
  }

  return (
    <section className="mx-auto max-w-xl space-y-4 px-3 py-3.5 sm:px-6 sm:py-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
        <p className="text-xs text-muted sm:text-sm">Customize reading paper, narration, and offline storage.</p>
      </header>

      <section className="card space-y-5">
        <div className="space-y-2.5">
          <h2 className="text-sm font-bold sm:text-base">Appearance</h2>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS.map((t) => {
              const selected = (prefs?.theme ?? "dark") === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTheme(t.id)}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border text-xs font-semibold transition-all active:scale-95 ${
                    selected
                      ? "border-saffron bg-saffron/15 text-saffron ring-1 ring-saffron/30"
                      : "border-[var(--border)] bg-[var(--surface-elevated)]/30 text-muted hover:text-foreground"
                  }`}
                >
                  <span className={`h-6 w-6 rounded-full border ${t.swatch}`} aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Reading translation</span>
          <select
            className="select-control"
            value={prefs?.translationLanguage ?? "en"}
            onChange={(event) => setTranslationLanguage(event.target.value as AppLanguage)}
          >
            {LANGUAGES.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}
          </select>
        </label>

        <label className="block space-y-2">
          <span className="flex items-center justify-between text-sm font-semibold">
            <span>Narration speed</span>
            <span className="tabular-nums text-saffron">{prefs?.ttsRate ?? 1}×</span>
          </span>
          <input
            className="h-11 w-full"
            type="range"
            min="0.5"
            max="2"
            step="0.1"
            value={prefs?.ttsRate ?? 1}
            onChange={(event) => setTtsRate(Number(event.target.value))}
          />
        </label>
      </section>

      <section className="card space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold sm:text-base">Bookmarks</h2>
          <span className="text-xs text-muted tabular-nums">{bookmarks.length}</span>
        </div>
        {bookmarks.length ? (
          <ul className="space-y-2">
            {bookmarks.map((bookmark) => (
              <li key={bookmark.id}>
                <LocalLink
                  className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-sm transition-colors hover:border-saffron/50"
                  href={readingPath(bookmark.scriptureId, bookmark.chapterNumber, bookmark.verseNumber)}
                >
                  <span className="truncate font-medium">{bookmark.label ?? "Open passage"}</span>
                  <ArrowRight size={14} className="shrink-0 text-saffron" />
                </LocalLink>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted sm:text-sm">Bookmark a passage to find it here.</p>
        )}
      </section>

      <section className="card space-y-3">
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold sm:text-base">Privacy and storage</h2>
          <p className="text-xs text-muted sm:text-sm">Reading activity and Jaap counts are stored on this device.</p>
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" className="btn-outline w-full justify-start" onClick={exportData}>
            <Download size={16} /> Export personal data
          </button>
          <button
            type="button"
            className="btn-outline w-full justify-start"
            onClick={async () => {
              try {
                await caches.delete("moksha-chapters-v1");
                setStatus("Chapter downloads cleared.");
              } catch { setStatus("Unable to clear chapter downloads."); }
            }}
          >
            Clear chapter downloads
          </button>
          <button
            type="button"
            className="inline-flex min-h-12 w-full items-center justify-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-700 transition-all hover:bg-red-500/15 active:scale-[0.98] dark:text-red-300"
            onClick={() => setConfirm(true)}
          >
            <Trash2 size={16} /> Delete personal data
          </button>
        </div>
        {confirm && (
          <div className="space-y-3 rounded-2xl border border-red-500/40 bg-red-500/10 p-3.5">
            <p className="text-xs leading-relaxed text-foreground sm:text-sm">
              This permanently removes local Jaap history, bookmarks, reading progress and settings.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn-primary bg-red-700 hover:bg-red-800" onClick={clearData}>
                Permanently delete
              </button>
              <button type="button" className="btn-outline" onClick={() => setConfirm(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {status && <p role="status" className="text-xs font-medium text-saffron">{status}</p>}
      </section>
    </section>
  );
}
