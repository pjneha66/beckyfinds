"use client";

import React, { useEffect, useState } from "react";
import { Bell, BellOff, RotateCcw, Volume2 } from "lucide-react";
import { PRAYERS } from "@/data/prayers";
import { ROSARY_MYSTERY_SETS } from "@/data/rosary";
import { DIVINE_MERCY_PRAYERS, STATIONS_OF_THE_CROSS } from "@/data/calendar";
import { useGraceStore } from "@/stores/useGraceStore";
import { playSoftChime, speakText } from "@/lib/tts";

type PrayTab = "library" | "rosary" | "rope" | "chaplet" | "novena" | "stations";

function getRosaryStepLabel(bead: number): { prayer: string; detail: string } {
  if (bead === 0) return { prayer: "Sign of the Cross & Apostles' Creed", detail: "Opening Crucifix" };
  if (bead === 1) return { prayer: "Our Father", detail: "Opening large bead" };
  if (bead >= 2 && bead <= 4)
    return { prayer: "Hail Mary (Faith, Hope, Charity)", detail: `Opening bead ${bead - 1} of 3` };
  if (bead === 5) return { prayer: "Glory Be", detail: "Transition to First Decade" };

  const decadeOffset = bead - 6;
  const decade = Math.floor(decadeOffset / 11) + 1;
  const stepInDecade = decadeOffset % 11;

  if (decade > 5) {
    return { prayer: "Hail, Holy Queen & Closing Prayer", detail: "Rosary Complete" };
  }
  if (stepInDecade === 0) {
    return { prayer: `Decade ${decade}: Our Father`, detail: `Announce Mystery ${decade}` };
  }
  return {
    prayer: `Decade ${decade}: Hail Mary (${stepInDecade}/10)`,
    detail: "Meditate on the Mystery",
  };
}

export default function PrayPage() {
  const [tab, setTab] = useState<PrayTab>("library");
  const [filterTradition, setFilterTradition] = useState<string>("All");
  const [chimeEnabled, setChimeEnabled] = useState(false);
  const [tapBurst, setTapBurst] = useState(0);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("gracepath-pray-chime");
      if (saved === "true") setChimeEnabled(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleChime = () => {
    setChimeEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("gracepath-pray-chime", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const triggerTapFeedback = (playChimeNow = false) => {
    setTapBurst((c) => c + 1);
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(12);
    }
    if (chimeEnabled && playChimeNow) {
      playSoftChime(528, 0.9);
    }
  };

  const rosarySetId = useGraceStore((s) => s.rosarySet);
  const setRosarySet = useGraceStore((s) => s.setRosarySet);
  const rosaryBead = useGraceStore((s) => s.rosaryBead);
  const setRosaryBead = useGraceStore((s) => s.setRosaryBead);

  const jesusCount = useGraceStore((s) => s.jesusPrayerCount);
  const jesusTarget = useGraceStore((s) => s.jesusPrayerTarget);
  const jesusSessions = useGraceStore((s) => s.jesusPrayerTotalSessions);
  const incrementJesus = useGraceStore((s) => s.incrementJesusPrayer);
  const resetJesus = useGraceStore((s) => s.resetJesusPrayer);
  const setJesusTarget = useGraceStore((s) => s.setJesusPrayerTarget);

  const chapletBead = useGraceStore((s) => s.chapletBead);
  const setChapletBead = useGraceStore((s) => s.setChapletBead);
  const novenaDay = useGraceStore((s) => s.novenaDay);
  const setNovenaDay = useGraceStore((s) => s.setNovenaDay);

  const setAudio = useGraceStore((s) => s.setAudio);

  const activeRosarySet =
    ROSARY_MYSTERY_SETS.find((m) => m.id === rosarySetId) || ROSARY_MYSTERY_SETS[0];
  const rosaryStep = getRosaryStepLabel(rosaryBead);
  const activeDecade =
    rosaryBead >= 6 ? Math.min(4, Math.floor((rosaryBead - 6) / 11)) : 0;
  const activeMystery = activeRosarySet.mysteries[activeDecade];

  const filteredPrayers =
    filterTradition === "All"
      ? PRAYERS
      : PRAYERS.filter((p) => p.tradition === filterTradition || p.tradition === "All Christians");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold">Pray</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Traditional prayers, interactive Rosary beads, and the Jesus Prayer rope.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap" role="tablist">
        {[
          { id: "library", label: "Prayer Library" },
          { id: "rosary", label: "Digital Rosary" },
          { id: "chaplet", label: "Divine Mercy" },
          { id: "rope", label: "Jesus Prayer Rope" },
          { id: "novena", label: "9-Day Novena" },
          { id: "stations", label: "Stations of the Cross" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id as PrayTab)}
            className="px-4 py-2 rounded-xl text-sm font-medium border min-h-[44px]"
            style={{
              backgroundColor: tab === t.id ? "var(--gp-blue)" : "var(--gp-surface)",
              color: tab === t.id ? "#FFF9F0" : "var(--gp-text)",
              borderColor: tab === t.id ? "var(--gp-blue)" : "var(--gp-border)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Prayer Library */}
      {tab === "library" && (
        <div className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            {["All", "All Christians", "Catholic", "Eastern Orthodox", "Protestant"].map((tr) => (
              <button
                key={tr}
                type="button"
                onClick={() => setFilterTradition(tr)}
                className="px-3 py-1.5 rounded-full text-xs font-medium border min-h-[36px]"
                style={{
                  backgroundColor: filterTradition === tr ? "var(--gp-surface-alt)" : "transparent",
                  borderColor: "var(--gp-border)",
                }}
              >
                {tr}
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredPrayers.map((p) => (
              <article
                key={p.id}
                className="rounded-2xl border p-5 space-y-3"
                style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: "var(--gp-gold)" }}
                    >
                      {p.tradition} • {p.category}
                    </span>
                    <h2 className="font-display text-lg font-semibold mt-0.5">{p.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAudio({ title: p.title, subtitle: p.tradition, isPlaying: true });
                      speakText(p.text, { onEnd: () => setAudio({ isPlaying: false }) });
                    }}
                    aria-label={`Listen to ${p.title}`}
                    className="p-2 rounded-xl min-w-[40px] min-h-[40px] flex items-center justify-center"
                    style={{ backgroundColor: "var(--gp-surface-alt)" }}
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="font-reading text-sm leading-relaxed whitespace-pre-line">{p.text}</p>
                <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
                  Source: {p.source}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Digital Rosary */}
      {tab === "rosary" && (
        <section
          className="rounded-2xl border p-5 space-y-5"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">Digital Rosary</h2>
              <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
                Catholic devotion • Progress is saved locally
              </p>
            </div>
            <select
              aria-label="Select Rosary Mystery Set"
              value={rosarySetId}
              onChange={(e) =>
                setRosarySet(e.target.value as "joyful" | "sorrowful" | "glorious" | "luminous")
              }
              className="rounded-xl border px-3 py-2 text-sm min-h-[44px]"
              style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
            >
              {ROSARY_MYSTERY_SETS.map((set) => (
                <option key={set.id} value={set.id}>
                  {set.name} ({set.days})
                </option>
              ))}
            </select>
          </div>

          <div
            className="rounded-xl p-4 space-y-2"
            style={{ backgroundColor: "var(--gp-surface-alt)" }}
          >
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--gp-gold)" }}>
              Mystery {activeMystery.number}: {activeMystery.title}
            </div>
            <p className="text-sm">{activeMystery.reflection}</p>
            <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
              Scripture: {activeMystery.scripture} • Fruit: {activeMystery.fruit}
            </div>
          </div>

          <div className="text-center space-y-3 py-2">
            <div className="text-xs uppercase tracking-wider" style={{ color: "var(--gp-muted)" }}>
              Bead {rosaryBead + 1} of 60 • {rosaryStep.detail}
            </div>
            <div className="font-display text-xl font-semibold">{rosaryStep.prayer}</div>

            {/* Circular Rosary Bead Progress Ring */}
            <div className="relative flex flex-col items-center justify-center py-2">
              <div className="relative w-44 h-44 flex items-center justify-center">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 180 180"
                  className="absolute inset-0 w-full h-full -rotate-90"
                >
                  <circle
                    cx="90"
                    cy="90"
                    r="78"
                    fill="none"
                    stroke="var(--gp-border)"
                    strokeWidth="8"
                  />
                  <circle
                    cx="90"
                    cy="90"
                    r="78"
                    fill="none"
                    stroke="var(--gp-gold)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 78}
                    strokeDashoffset={2 * Math.PI * 78 * (1 - (rosaryBead + 1) / 60)}
                    className="transition-all duration-300"
                  />
                </svg>
                {tapBurst > 0 && (
                  <span
                    key={`rosary-tap-${tapBurst}`}
                    aria-hidden="true"
                    className="animate-gp-bead-float pointer-events-none absolute top-4 left-1/2 text-xs font-bold"
                    style={{ color: "var(--gp-gold)" }}
                  >
                    +1
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const next = rosaryBead >= 59 ? 0 : rosaryBead + 1;
                    setRosaryBead(next);
                    const decadeBoundary = next >= 6 && (next - 6) % 11 === 0;
                    triggerTapFeedback(decadeBoundary);
                  }}
                  className="relative z-10 w-32 h-32 rounded-full flex flex-col items-center justify-center shadow-sm active:scale-95 transition-transform px-2"
                  style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
                >
                  <span className="font-display text-2xl font-semibold">{rosaryBead + 1}</span>
                  <span className="text-[11px] opacity-90">of 60 • Tap</span>
                </button>
              </div>
            </div>

            <div className="flex justify-center gap-2.5 flex-wrap pt-1">
              <button
                type="button"
                onClick={toggleChime}
                aria-pressed={chimeEnabled}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs font-medium min-h-[44px]"
                style={{
                  borderColor: chimeEnabled ? "var(--gp-gold)" : "var(--gp-border)",
                  color: chimeEnabled ? "var(--gp-gold)" : "var(--gp-muted)",
                }}
              >
                {chimeEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                {chimeEnabled ? "Chime on" : "Chime off"}
              </button>
              <button
                type="button"
                onClick={() => setRosaryBead(0)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm min-h-[44px]"
                style={{ borderColor: "var(--gp-border)" }}
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Jesus Prayer Rope */}
      {tab === "rope" && (
        <section
          className="rounded-2xl border p-5 space-y-5 text-center"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 text-left">
            <div>
              <h2 className="font-display text-xl font-semibold">Jesus Prayer &amp; Prayer Rope</h2>
              <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
                Eastern Orthodox tradition • Completed rounds: {jesusSessions}
              </p>
            </div>
            <div className="flex gap-1.5">
              {[33, 50, 100].map((target) => (
                <button
                  key={target}
                  type="button"
                  onClick={() => setJesusTarget(target)}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px]"
                  style={{
                    backgroundColor: jesusTarget === target ? "var(--gp-surface-alt)" : "transparent",
                    borderColor: "var(--gp-border)",
                  }}
                >
                  {target} knots
                </button>
              ))}
            </div>
          </div>

          <blockquote className="font-reading text-lg italic max-w-md mx-auto">
            “Lord Jesus Christ, Son of God, have mercy on me, a sinner.”
          </blockquote>

          <div className="flex flex-col items-center gap-4 py-2">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg
                aria-hidden="true"
                viewBox="0 0 180 180"
                className="absolute inset-0 w-full h-full -rotate-90"
              >
                <circle
                  cx="90"
                  cy="90"
                  r="78"
                  fill="none"
                  stroke="var(--gp-border)"
                  strokeWidth="8"
                />
                <circle
                  cx="90"
                  cy="90"
                  r="78"
                  fill="none"
                  stroke="var(--gp-gold)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 78}
                  strokeDashoffset={
                    2 * Math.PI * 78 * (1 - Math.min(1, jesusCount / Math.max(1, jesusTarget)))
                  }
                  className="transition-all duration-300"
                />
              </svg>
              {tapBurst > 0 && (
                <span
                  key={`rope-tap-${tapBurst}`}
                  aria-hidden="true"
                  className="animate-gp-bead-float pointer-events-none absolute top-4 left-1/2 text-xs font-bold"
                  style={{ color: "var(--gp-gold)" }}
                >
                  +1
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  const completed = jesusCount + 1 >= jesusTarget;
                  triggerTapFeedback(completed);
                  incrementJesus();
                }}
                className="relative z-10 w-32 h-32 rounded-full border-2 flex flex-col items-center justify-center shadow-sm active:scale-95 transition-transform"
                style={{
                  borderColor: "var(--gp-gold)",
                  backgroundColor: "var(--gp-surface-alt)",
                }}
              >
                <span className="font-display text-3xl font-semibold">{jesusCount}</span>
                <span className="text-[11px] mt-0.5" style={{ color: "var(--gp-muted)" }}>
                  of {jesusTarget} • Tap
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap justify-center">
              <button
                type="button"
                onClick={toggleChime}
                aria-pressed={chimeEnabled}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium min-h-[40px]"
                style={{
                  borderColor: chimeEnabled ? "var(--gp-gold)" : "var(--gp-border)",
                  color: chimeEnabled ? "var(--gp-gold)" : "var(--gp-muted)",
                }}
              >
                {chimeEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                {chimeEnabled ? "Chime on" : "Chime off"}
              </button>
              <button
                type="button"
                onClick={resetJesus}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs min-h-[40px]"
                style={{ borderColor: "var(--gp-border)" }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Counter
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Divine Mercy Chaplet */}
      {tab === "chaplet" && (
        <section
          className="rounded-2xl border p-5 space-y-4 text-center"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <div className="text-left">
            <h2 className="font-display text-xl font-semibold">Divine Mercy Chaplet</h2>
            <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
              Catholic devotion • Bead {chapletBead + 1} of 60
            </p>
          </div>
          <div className="rounded-xl p-4 font-reading text-base" style={{ backgroundColor: "var(--gp-surface-alt)" }}>
            {chapletBead === 0
              ? DIVINE_MERCY_PRAYERS.opening
              : chapletBead >= 57
              ? DIVINE_MERCY_PRAYERS.closingHolyGod
              : (chapletBead - 1) % 11 === 0
              ? DIVINE_MERCY_PRAYERS.eternalFather
              : DIVINE_MERCY_PRAYERS.sorrowfulPassion}
          </div>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setChapletBead(0)}
              className="px-4 py-2.5 rounded-xl border text-sm min-h-[44px]"
              style={{ borderColor: "var(--gp-border)" }}
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setChapletBead(chapletBead >= 59 ? 0 : chapletBead + 1)}
              className="px-6 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
              style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
            >
              {chapletBead >= 59 ? "Finish & Restart" : "Next Bead"}
            </button>
          </div>
        </section>
      )}

      {/* 9-Day Novena */}
      {tab === "novena" && (
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-semibold">9-Day Novena of Grace &amp; Peace</h2>
              <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
                Day {novenaDay} of 9 • Nine-day journey of focused prayer
              </p>
            </div>
            <div className="flex gap-1 flex-wrap">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setNovenaDay(d)}
                  className="w-9 h-9 rounded-lg border text-xs font-semibold"
                  style={{
                    backgroundColor: novenaDay === d ? "var(--gp-blue)" : "var(--gp-bg)",
                    color: novenaDay === d ? "#FFF9F0" : "var(--gp-text)",
                    borderColor: "var(--gp-border)",
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-xl p-4 space-y-2" style={{ backgroundColor: "var(--gp-surface-alt)" }}>
            <div className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
              Day {novenaDay} Intention
            </div>
            <p className="font-reading text-sm leading-relaxed">
              Lord Jesus Christ, on Day {novenaDay} of this novena, we place our intentions before You.
              Grant us steadfast faith, humble hearts, and peace that surpasses all understanding.
              (Conclude with the Lord&apos;s Prayer and Glory Be.)
            </p>
          </div>
        </section>
      )}

      {/* Stations of the Cross */}
      {tab === "stations" && (
        <section className="space-y-3">
          <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
            Traditional 14 Stations of the Cross. Scriptural and traditional stations are labeled separately.
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {STATIONS_OF_THE_CROSS.map((s) => (
              <article
                key={s.station}
                className="rounded-2xl border p-4 space-y-1.5"
                style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: "var(--gp-gold)" }}>
                    Station {s.station}
                  </span>
                  <span className="text-[11px]" style={{ color: "var(--gp-muted)" }}>
                    {s.basis}
                  </span>
                </div>
                <h3 className="font-display text-base font-semibold">{s.title}</h3>
                <p className="text-xs leading-relaxed">{s.reflection}</p>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
