"use client";

import { useEffect, useState } from "react";
import { usePreferencesStore } from "@/lib/stores";
import { db, type Bookmark } from "@/lib/db";
import { LocalLink } from "@/lib/navigation";
import { readingPath } from "@/lib/reading-path";

const themes = ["light", "dark", "sepia"] as const;

export default function SettingsPage() {
  const { prefs, setTheme, setTtsRate } = usePreferencesStore();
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

  return <section className="mx-auto max-w-xl space-y-4 p-4">
    <h1 className="text-2xl font-bold">Settings</h1>
    <section className="card space-y-3">
      <h2 className="font-semibold">Appearance</h2>
      <div className="flex flex-wrap gap-2">{themes.map((theme) =>
        <button key={theme} className="btn-outline capitalize" aria-pressed={theme === prefs?.theme} onClick={() => setTheme(theme)}>{theme}</button>
      )}</div>
      <label className="flex flex-col">Narration speed · {prefs?.ttsRate ?? 1}×
        <input className="min-h-11" type="range" min="0.5" max="2" step="0.1" value={prefs?.ttsRate ?? 1}
          onChange={(event) => setTtsRate(Number(event.target.value))} />
      </label>
    </section>
    <section className="card space-y-2">
      <h2 className="font-semibold">Bookmarks</h2>
      {bookmarks.length ? <ul>{bookmarks.map((bookmark) =>
        <li key={bookmark.id}><LocalLink className="inline-flex min-h-11 items-center underline"
          href={readingPath(bookmark.scriptureId, bookmark.chapterNumber, bookmark.verseNumber)}>{bookmark.label ?? "Open passage"}</LocalLink></li>
      )}</ul> : <p>Bookmark a passage to find it here.</p>}
    </section>
    <section className="card space-y-3">
      <h2 className="font-semibold">Privacy and storage</h2>
      <p>Reading activity and Jaap counts are stored on this device.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-outline" onClick={exportData}>Export personal data</button>
        <button className="btn-outline" onClick={() => setConfirm(true)}>Delete personal data</button>
        <button className="btn-outline" onClick={async () => {
          try {
            await caches.delete("moksha-chapters-v1");
            setStatus("Chapter downloads cleared.");
          } catch { setStatus("Unable to clear chapter downloads."); }
        }}>Clear chapter downloads</button>
      </div>
      {confirm && <div className="space-y-2">
        <p>This permanently removes local Jaap history, bookmarks, reading progress and settings.</p>
        <button className="btn-primary mr-2" onClick={clearData}>Permanently delete</button>
        <button className="btn-outline" onClick={() => setConfirm(false)}>Cancel</button>
      </div>}
      {status && <p role="status">{status}</p>}
    </section>
  </section>;
}
