"use client";

import { useEffect, useRef, useState } from "react";
import { db, type JaapSession } from "@/lib/db";
import { localDate } from "@/lib/local-date";

const MANTRA_PRESETS = [
  { id: "ram", label: "Shri Ram Jai Ram Jai Jai Ram", devanagari: "श्री राम जय राम जय जय राम" },
  { id: "ramram", label: "Ram Ram", devanagari: "राम राम" },
  { id: "hare-krishna", label: "Hare Krishna Mahamantra", devanagari: "हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे। हरे राम हरे राम राम राम हरे हरे।" },
  { id: "om-namah-shivaya", label: "Om Namah Shivaya", devanagari: "ओम नमः शिवाय" },
  { id: "radhe-radhe", label: "Radhe Radhe", devanagari: "राधे राधे" },
  { id: "jai-shri-krishna", label: "Jai Shri Krishna", devanagari: "जय श्री कृष्ण" },
  { id: "ganesh", label: "Om Gan Ganapataye Namah", devanagari: "ओम गण गणपतये नमः" },
  { id: "gayatri", label: "Gayatri Mantra", devanagari: "" },
  { id: "mahamrityunjaya", label: "Mahamrityunjaya Mantra", devanagari: "" },
  { id: "vasudevaya", label: "Om Namo Bhagavate Vasudevaya", devanagari: "ओम नमो भगवते वासुदेवाय" },
  { id: "narayanaya", label: "Om Namo Narayanaya", devanagari: "ओम नमो नारायणाय" },
  { id: "custom", label: "Custom mantra", devanagari: "" },
];

const COUNT_PRESETS = [11, 21, 51, 108, 1008];

export default function JaapPage() {
  const [history, setHistory] = useState<JaapSession[]>([]);
  const [ready, setReady] = useState(false);
  const [mantraId, setMantraId] = useState("ram");
  const [custom, setCustom] = useState("");
  const [target, setTarget] = useState(108);
  const [paused, setPaused] = useState(false);
  const [haptic, setHaptic] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<JaapSession | null>(null);
  const session = history.find((row) => row.id === active.current?.id);
  const count = session?.count ?? 0;
  const mantra = MANTRA_PRESETS.find((item) => item.id === mantraId)!;
  const today = localDate();
  const dailyCount = history.filter((row) => row.date === today).reduce((sum, row) => sum + row.count, 0);
  const lifetime = history.reduce((sum, row) => sum + row.count, 0);
  const malas = history.reduce((sum, row) => sum + Math.floor(row.count / 108), 0);

  useEffect(() => {
    let mounted = true;
    void db.jaapSessions.orderBy("date").reverse().toArray().then((rows) => {
      if (!mounted) return;
      const latest = rows.filter((row) => row.date === localDate()).sort((a, b) => b.startedAt - a.startedAt)[0];
      if (latest) {
        active.current = latest;
        const found = MANTRA_PRESETS.find((item) => item.label === latest.mantra);
        setMantraId(found?.id ?? "custom");
        if (!found) setCustom(latest.mantra);
        setTarget(latest.target);
        setHaptic(latest.haptic);
      }
      setHistory(rows);
      setReady(true);
    }).catch(() => setError("Local storage is unavailable. Jaap progress cannot be saved."));
    return () => { mounted = false; };
  }, []);

  function addCount() {
    const label = mantraId === "custom" ? custom.trim() : mantra.label;
    if (!ready || paused || !label || !Number.isInteger(target) || target < 1 || target > 100000) return;
    const now = Date.now();
    const existing = active.current;
    const previous = existing?.date === today && !existing.completed ? existing : null;
    const nextCount = (previous?.count ?? 0) + 1;
    const completed = nextCount >= target;
    const next: JaapSession = {
      id: previous?.id ?? crypto.randomUUID(),
      mantra: label, target, count: nextCount, completed, date: today, haptic, bell: false,
      startedAt: previous?.startedAt ?? now,
      durationSeconds: Math.floor((now - (previous?.startedAt ?? now)) / 1000),
      endedAt: completed ? now : undefined,
    };
    active.current = next;
    setHistory((rows) => [next, ...rows.filter((row) => row.id !== next.id)]);
    void db.jaapSessions.put(next).catch(() => setError("A count could not be saved on this device."));
    if (haptic) navigator.vibrate?.(completed ? [80, 60, 80] : 10);
  }

  return <div className="mx-auto max-w-lg space-y-4 p-4">
    <h1 className="text-2xl font-bold">Ram Naam Jaap</h1>
    <section className="card space-y-4">
      <label className="block">Mantra
        <select className="block min-h-11 w-full bg-transparent" value={mantraId} onChange={(event) => {
          active.current = null;
          setMantraId(event.target.value);
        }}>
          {MANTRA_PRESETS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      {mantraId === "custom" && <label className="block">Custom mantra
        <input className="min-h-11 w-full bg-transparent border rounded p-2" value={custom} maxLength={160} onChange={(event) => {
          active.current = null;
          setCustom(event.target.value);
        }} />
      </label>}
      {mantra.devanagari && <p lang="sa" className="serif-hi text-center text-xl">{mantra.devanagari}</p>}
      <label className="block">Session target
        <input className="ml-3 min-h-11 w-24 bg-transparent border rounded p-2" type="number" min="1" max="100000" list="targets" value={target || ""}
          onChange={(event) => setTarget(Number(event.target.value))} />
        <datalist id="targets">{COUNT_PRESETS.map((value) => <option key={value} value={value} />)}</datalist>
      </label>
      <p className="text-center text-4xl font-semibold tabular-nums" aria-live="polite">{count}</p>
      <div className="grid grid-cols-12 gap-1" aria-hidden="true">
        {Array.from({ length: 108 }, (_, index) => <span key={index} className={`aspect-square rounded-full ${index < (count % 108 || (count ? 108 : 0)) ? "bg-saffron" : "bg-sand dark:bg-white/15"}`} />)}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-primary" disabled={!ready || paused || target < 1 || target > 100000 || (mantraId === "custom" && !custom.trim())} onClick={addCount}>Count one Jaap</button>
        <button className="btn-outline" onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"}</button>
      </div>
      {session?.completed && <p role="status">Session target reached. Your next tap starts a new session.</p>}
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={haptic} onChange={(event) => setHaptic(event.target.checked)} /> Haptic feedback</label>
      <p className="text-sm text-muted">Counts are saved locally after each tap.</p>
      {error && <p role="alert">{error}</p>}
    </section>
    <dl className="card grid grid-cols-3 gap-2 text-center">
      <div><dt>Today</dt><dd className="text-xl font-bold">{dailyCount}</dd></div>
      <div><dt>Lifetime</dt><dd className="text-xl font-bold">{lifetime}</dd></div>
      <div><dt>Malas</dt><dd className="text-xl font-bold">{malas}</dd></div>
    </dl>
    {history.length > 0 && <details className="card">
      <summary className="cursor-pointer py-2">Session history</summary>
      <ul className="space-y-2">{history.map((row) => <li key={row.id}>{row.date} · {row.mantra} · {row.count}/{row.target}</li>)}</ul>
    </details>}
  </div>;
}
