"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, Radio, Vibrate, Volume2, VolumeX } from "lucide-react";
import { db, type JaapSession } from "@/lib/db";
import { localDate } from "@/lib/local-date";
import { MandalaBackdrop } from "@/components/sacred-art";
import { getActiveDrone, startDrone, stopDrone } from "@/lib/drones";

function playTempleBell(malaComplete: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(malaComplete ? 528 : 432, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (malaComplete ? 1.4 : 0.45));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (malaComplete ? 1.45 : 0.5));
  } catch {
    // audio context unavailable
  }
}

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
  const [bell, setBell] = useState(false);
  const [droneOn, setDroneOn] = useState(false);
  const [tapBurst, setTapBurst] = useState(0);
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
    try {
      setBell(localStorage.getItem("moksha-jaap-bell") === "1");
      setDroneOn(getActiveDrone() !== null);
    } catch {
      // ignore
    }
    const requestedMantra = new URLSearchParams(window.location.search).get("mantra");
    void db.jaapSessions.orderBy("date").reverse().toArray().then((rows) => {
      if (!mounted) return;
      let merged = rows;
      try {
        const cached = localStorage.getItem("moksha-jaap-latest");
        if (cached) {
          const parsed = JSON.parse(cached) as JaapSession;
          if (parsed.date === localDate() && !rows.some((r) => r.id === parsed.id && r.count >= parsed.count)) {
            merged = [parsed, ...rows.filter((r) => r.id !== parsed.id)];
            void db.jaapSessions.put(parsed).catch(() => {});
          }
        }
      } catch {
        // ignore storage errors
      }
      const latest = merged.filter((row) => row.date === localDate()).sort((a, b) => b.startedAt - a.startedAt)[0];
      if (requestedMantra && MANTRA_PRESETS.some((item) => item.id === requestedMantra)) {
        active.current = null;
        setMantraId(requestedMantra);
      } else if (latest) {
        active.current = latest;
        const found = MANTRA_PRESETS.find((item) => item.label === latest.mantra);
        setMantraId(found?.id ?? "custom");
        if (!found) setCustom(latest.mantra);
        setTarget(latest.target);
        setHaptic(latest.haptic);
      }
      setHistory(merged);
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
    try {
      localStorage.setItem("moksha-jaap-latest", JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    void db.jaapSessions.put(next).catch(() => setError("A count could not be saved on this device."));
    if (haptic) navigator.vibrate?.(completed ? [80, 60, 80] : 10);
    if (bell) playTempleBell(nextCount % 108 === 0 || completed);
    setTapBurst((n) => n + 1);
  }

  const beadProgress = count % 108 || (count > 0 ? 108 : 0);
  const malaNumber = Math.floor(Math.max(0, count - 1) / 108) + 1;
  const ringPct = Math.min(100, Math.round((beadProgress / 108) * 100));
  const ringRadius = 78;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (ringPct / 100) * ringCircumference;

  return (
    <div className="mx-auto max-w-xl space-y-4 px-3 py-3 sm:space-y-5 sm:px-6 sm:py-6">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight sm:text-3xl">Ram Naam Jaap</h1>
          <p className="hidden text-sm text-muted sm:block">Tap the mala center to count each chant. Saved locally on your device.</p>
        </div>
        <span className="pill-badge shrink-0">Mala {malaNumber}</span>
      </header>

      <section className="card space-y-3.5 p-3.5 sm:space-y-5 sm:p-5">
        <div className="grid grid-cols-[1fr_76px] gap-2 sm:grid-cols-[1fr_120px] sm:gap-3">
          <label className="block min-w-0 text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-xs">
            Mantra
            <select
              className="select-control mt-1 truncate py-2 text-xs sm:text-sm"
              value={mantraId}
              onChange={(event) => {
                active.current = null;
                setMantraId(event.target.value);
              }}
            >
              {MANTRA_PRESETS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>

          <label className="block text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-xs">
            Target
            <input
              className="field-control mt-1 px-2 text-center text-xs tabular-nums sm:text-sm"
              type="number"
              min="1"
              max="100000"
              list="targets"
              aria-label="Session target"
              value={target || ""}
              onChange={(event) => setTarget(Number(event.target.value))}
            />
            <datalist id="targets">{COUNT_PRESETS.map((value) => <option key={value} value={value} />)}</datalist>
          </label>
        </div>

        <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Target presets">
          {COUNT_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setTarget(preset)}
              aria-pressed={target === preset}
              className={`min-h-10 rounded-xl border text-xs font-semibold tabular-nums transition-all active:scale-95 ${
                target === preset
                  ? "border-saffron bg-saffron/15 text-saffron"
                  : "border-[var(--border)] bg-[var(--surface-elevated)]/40 text-muted hover:text-foreground"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>

        {mantraId === "custom" && (
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-muted sm:text-xs">
            Custom mantra
            <input
              className="field-control mt-1"
              value={custom}
              maxLength={160}
              placeholder="Enter your mantra"
              onChange={(event) => {
                active.current = null;
                setCustom(event.target.value);
              }}
            />
          </label>
        )}

        {mantra.devanagari && (
          <div className="rounded-2xl border border-[var(--border)] bg-saffron/5 px-3 py-2 text-center sm:px-4 sm:py-3">
            <p lang="sa" className="serif-hi text-lg leading-snug text-saffron sm:text-2xl">{mantra.devanagari}</p>
          </div>
        )}

        <div className="relative flex flex-col items-center justify-center overflow-hidden py-2 sm:py-4">
          <MandalaBackdrop />
          <div className="relative flex h-52 w-52 items-center justify-center sm:h-56 sm:w-56">
            {tapBurst > 0 && (
              <span
                key={tapBurst}
                aria-hidden="true"
                className="animate-syllable-float pointer-events-none absolute left-1/2 top-4 z-20 text-sm font-bold text-saffron"
              >
                ॐ +1
              </span>
            )}
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 192 192" aria-hidden="true">
              <circle
                cx="96"
                cy="96"
                r={ringRadius}
                fill="none"
                stroke="var(--border)"
                strokeWidth="8"
                strokeDasharray="3 5"
              />
              <circle
                cx="96"
                cy="96"
                r={ringRadius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                transform="rotate(-90 96 96)"
                className="transition-all duration-200"
              />
              {/* Top Sumeru crown bead */}
              <circle cx="96" cy="18" r="6" fill="#C9A227" stroke="#FFF8ED" strokeWidth="1.5" />
            </svg>
            <button
              type="button"
              aria-label="Count one Jaap"
              disabled={!ready || paused || target < 1 || target > 100000 || (mantraId === "custom" && !custom.trim())}
              onClick={addCount}
              className="relative z-10 flex h-36 w-36 flex-col items-center justify-center rounded-full bg-gradient-to-br from-amber-600 to-amber-800 text-white shadow-[0_12px_32px_-6px_rgba(217,119,6,0.55)] transition-transform active:scale-95 disabled:opacity-50 sm:h-40 sm:w-40"
            >
              <span className="text-4xl font-bold leading-none tabular-nums sm:text-5xl" aria-live="polite">{count}</span>
              <span className="mt-1.5 text-[11px] font-medium uppercase tracking-wider text-amber-100">
                of {target}
              </span>
            </button>
          </div>
          <p className="mt-1 text-xs font-semibold tracking-wide text-muted tabular-nums">
            Mala {malaNumber} · {beadProgress} / 108 · Tap to count
          </p>
        </div>

        <div className="grid grid-cols-4 gap-1.5 border-t border-[var(--border)] pt-3">
          <button
            type="button"
            aria-pressed={paused}
            onClick={() => setPaused(!paused)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[11px] font-semibold transition-all active:scale-95 ${
              paused
                ? "border-saffron bg-saffron/15 text-saffron"
                : "border-[var(--border)] bg-[var(--surface-elevated)]/40 text-foreground hover:border-saffron/50"
            }`}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
            <span>{paused ? "Resume" : "Pause"}</span>
          </button>
          <button
            type="button"
            aria-pressed={bell}
            onClick={() => {
              const next = !bell;
              setBell(next);
              try {
                localStorage.setItem("moksha-jaap-bell", next ? "1" : "0");
              } catch {
                // ignore
              }
            }}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[11px] font-semibold transition-all active:scale-95 ${
              bell
                ? "border-saffron bg-saffron/15 text-saffron"
                : "border-[var(--border)] bg-[var(--surface-elevated)]/40 text-foreground hover:border-saffron/50"
            }`}
          >
            {bell ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span className="whitespace-nowrap">{bell ? "Bell on" : "Bell off"}</span>
          </button>
          <button
            type="button"
            aria-pressed={droneOn}
            onClick={() => {
              if (droneOn) {
                stopDrone();
                setDroneOn(false);
              } else if (startDrone("om")) {
                setDroneOn(true);
              }
            }}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[11px] font-semibold transition-all active:scale-95 ${
              droneOn
                ? "border-saffron bg-saffron/15 text-saffron"
                : "border-[var(--border)] bg-[var(--surface-elevated)]/40 text-foreground hover:border-saffron/50"
            }`}
          >
            <Radio size={16} />
            <span className="whitespace-nowrap">{droneOn ? "Om on" : "Om drone"}</span>
          </button>
          <button
            type="button"
            aria-pressed={haptic}
            onClick={() => setHaptic(!haptic)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[11px] font-semibold transition-all active:scale-95 ${
              haptic
                ? "border-saffron bg-saffron/15 text-saffron"
                : "border-[var(--border)] bg-[var(--surface-elevated)]/40 text-foreground hover:border-saffron/50"
            }`}
          >
            <Vibrate size={16} />
            <span>Haptic</span>
          </button>
        </div>

        {count > 0 && count % 108 === 0 && (
          <p role="status" className="rounded-xl border border-gold/50 bg-gold/15 px-3 py-2.5 text-center text-sm font-semibold text-saffron">
            108 Mala Round Complete · Om Shanti
          </p>
        )}

        {session?.completed && (
          <p role="status" className="rounded-xl border border-saffron/40 bg-saffron/10 px-3 py-2 text-sm font-medium text-saffron">
            Session target reached. Your next tap starts a new session.
          </p>
        )}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </section>

      <dl className="card grid grid-cols-3 divide-x divide-[var(--border)] p-3 text-center sm:p-4">
        <div>
          <dt className="label-small">Today</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums sm:text-2xl">{dailyCount}</dd>
        </div>
        <div>
          <dt className="label-small">Lifetime</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums sm:text-2xl">{lifetime}</dd>
        </div>
        <div>
          <dt className="label-small">Malas</dt>
          <dd className="mt-0.5 text-xl font-bold tabular-nums sm:text-2xl">{malas}</dd>
        </div>
      </dl>

      {history.length > 0 && (
        <details className="card">
          <summary className="min-h-8 cursor-pointer py-1 text-sm font-semibold">Session history ({history.length})</summary>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {history.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-1.5 last:border-0">
                <span className="truncate">{row.date} · {row.mantra}</span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">{row.count}/{row.target}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
