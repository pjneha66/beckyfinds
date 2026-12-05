"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useGraceStore } from "@/stores/useGraceStore";
import { playSoftChime } from "@/lib/tts";

export default function MeditationPage() {
  const sessions = useGraceStore((s) => s.meditationSessions);
  const incrementSessions = useGraceStore((s) => s.incrementMeditationSessions);

  const [minutes, setMinutes] = useState(5);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playSoftChime(432, 2.0);
          incrementSessions();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, incrementSessions]);

  const selectMinutes = (m: number) => {
    setRunning(false);
    setMinutes(m);
    setSecondsLeft(m * 60);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-semibold">Christian Meditation &amp; Lectio Divina</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Silent prayer timer with gentle bell chime • Completed sessions: {sessions}
        </p>
      </div>

      <section
        className="rounded-2xl border p-6 text-center space-y-5"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <div className="flex justify-center gap-2">
          {[3, 5, 10, 15].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => selectMinutes(m)}
              className="px-3 py-1.5 rounded-xl border text-xs font-medium min-h-[36px]"
              style={{
                backgroundColor: minutes === m ? "var(--gp-surface-alt)" : "transparent",
                borderColor: "var(--gp-border)",
              }}
            >
              {m} min
            </button>
          ))}
        </div>

        <div className="font-display text-5xl font-semibold tracking-tight">
          {mins}:{secs}
        </div>

        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!running && secondsLeft === minutes * 60) playSoftChime(432, 1.0);
              setRunning(!running);
            }}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
            style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? "Pause" : "Start Stillness"}
          </button>
          <button
            type="button"
            onClick={() => selectMinutes(minutes)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm min-h-[44px]"
            style={{ borderColor: "var(--gp-border)" }}
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
        </div>
      </section>

      <section
        className="rounded-2xl border p-5 space-y-2"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <h2 className="font-display text-lg font-semibold">Lectio Divina (4 Movements)</h2>
        <ol className="text-sm space-y-1.5 list-decimal list-inside">
          <li><strong>Lectio (Read):</strong> Read a short passage slowly and attentively.</li>
          <li><strong>Meditatio (Reflect):</strong> Notice a word or phrase that speaks to your heart.</li>
          <li><strong>Oratio (Pray):</strong> Respond honestly to God in prayer.</li>
          <li><strong>Contemplatio (Rest):</strong> Rest quietly in God&apos;s presence.</li>
        </ol>
      </section>
    </div>
  );
}
