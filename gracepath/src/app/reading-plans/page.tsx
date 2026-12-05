"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { READING_PLANS } from "@/data/study";
import { useGraceStore } from "@/stores/useGraceStore";

export default function ReadingPlansPage() {
  const progress = useGraceStore((s) => s.readingPlanProgress);
  const togglePlanDay = useGraceStore((s) => s.togglePlanDay);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold">Reading Plans</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Flexible daily scripture journeys. Progress is saved locally with zero guilt.
        </p>
      </div>

      <div className="space-y-5">
        {READING_PLANS.map((plan) => {
          const completed = progress[plan.id] || [];
          const pct = Math.round((completed.length / plan.days.length) * 100);
          return (
            <section
              key={plan.id}
              className="rounded-2xl border p-5 space-y-4"
              style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold">{plan.title}</h2>
                  <p className="text-xs" style={{ color: "var(--gp-muted)" }}>
                    {plan.description}
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 rounded-full" style={{ backgroundColor: "var(--gp-surface-alt)" }}>
                  {completed.length}/{plan.days.length} days ({pct}%)
                </span>
              </div>

              <div className="space-y-2">
                {plan.days.map((d) => {
                  const done = completed.includes(d.day);
                  return (
                    <div
                      key={d.day}
                      className="flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5"
                      style={{ backgroundColor: "var(--gp-bg)", borderColor: "var(--gp-border)" }}
                    >
                      <button
                        type="button"
                        onClick={() => togglePlanDay(plan.id, d.day)}
                        className="flex items-center gap-3 text-left flex-1 min-h-[40px]"
                      >
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: "var(--gp-gold)" }} />
                        ) : (
                          <Circle className="w-5 h-5 shrink-0" style={{ color: "var(--gp-muted)" }} />
                        )}
                        <div>
                          <div className="text-sm font-medium">
                            Day {d.day}: {d.reference}
                          </div>
                          <div className="text-xs" style={{ color: "var(--gp-muted)" }}>
                            {d.focus}
                          </div>
                        </div>
                      </button>
                      <Link
                        href={d.href}
                        className="text-xs font-medium px-3 py-1.5 rounded-lg"
                        style={{ backgroundColor: "var(--gp-surface-alt)" }}
                      >
                        Read
                      </Link>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
