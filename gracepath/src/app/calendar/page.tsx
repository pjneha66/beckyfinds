"use client";

import React, { useState } from "react";
import { Calendar as CalendarIcon, Download } from "lucide-react";
import { getFeastDatesForYear, LITURGICAL_SEASONS } from "@/data/calendar";

export default function CalendarPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const feasts = getFeastDatesForYear(year);

  const downloadIcs = () => {
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//GracePath//Christian Calendar//EN",
    ];
    for (const f of feasts) {
      const y = f.date.getFullYear();
      const m = String(f.date.getMonth() + 1).padStart(2, "0");
      const d = String(f.date.getDate()).padStart(2, "0");
      lines.push("BEGIN:VEVENT");
      lines.push(`DTSTART;VALUE=DATE:${y}${m}${d}`);
      lines.push(`SUMMARY:${f.name}`);
      lines.push(`DESCRIPTION:${f.tradition}`);
      lines.push("END:VEVENT");
    }
    lines.push("END:VCALENDAR");

    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gracepath-christian-calendar-${year}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">Christian Calendar</h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
            Liturgical seasons, movable feast dates, and ICS calendar export.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            aria-label="Calendar year"
            value={year}
            min={1900}
            max={2199}
            onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())}
            className="w-24 rounded-xl border px-3 py-2 text-sm min-h-[40px]"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          />
          <button
            type="button"
            onClick={downloadIcs}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[40px]"
            style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
          >
            <Download className="w-4 h-4" /> Export .ICS
          </button>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LITURGICAL_SEASONS.map((s) => (
          <div
            key={s.name}
            className="rounded-2xl border p-4 space-y-1.5"
            style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
          >
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: s.hex }} />
              <span className="font-semibold text-sm">{s.name}</span>
            </div>
            <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
              Color: {s.color}
            </div>
            <p className="text-xs leading-relaxed">{s.description}</p>
          </div>
        ))}
      </section>

      <section
        className="rounded-2xl border p-5 space-y-3"
        style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
      >
        <h2 className="font-display text-lg font-semibold flex items-center gap-2">
          <CalendarIcon className="w-5 h-5" style={{ color: "var(--gp-gold)" }} />
          Major Feasts in {year}
        </h2>
        <div className="divide-y" style={{ borderColor: "var(--gp-border)" }}>
          {feasts.map((f) => (
            <div key={f.name} className="py-2.5 flex items-center justify-between gap-2 text-sm">
              <div>
                <div className="font-medium">{f.name}</div>
                <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
                  {f.tradition}
                </div>
              </div>
              <div className="font-medium text-xs sm:text-sm">
                {f.date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
