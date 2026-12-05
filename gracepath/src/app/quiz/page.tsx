"use client";

import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { QUIZ_QUESTIONS } from "@/data/learning";
import { useGraceStore } from "@/stores/useGraceStore";

export default function QuizPage() {
  const bestScore = useGraceStore((s) => s.quizBestScore);
  const setBestScore = useGraceStore((s) => s.setQuizBestScore);

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const q = QUIZ_QUESTIONS[index];

  const choose = (optIdx: number) => {
    if (selected !== null) return;
    setSelected(optIdx);
    if (optIdx === q.correctIndex) {
      const nextScore = score + 1;
      setScore(nextScore);
      setBestScore(nextScore);
    }
  };

  const next = () => {
    if (index + 1 >= QUIZ_QUESTIONS.length) {
      setFinished(true);
    } else {
      setIndex(index + 1);
      setSelected(null);
    }
  };

  const restart = () => {
    setIndex(0);
    setSelected(null);
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-semibold">Bible Quiz</h1>
        <p className="text-sm mt-0.5" style={{ color: "var(--gp-muted)" }}>
          Scripture &amp; early church quiz • Best score: {bestScore}/{QUIZ_QUESTIONS.length}
        </p>
      </div>

      {finished ? (
        <section
          className="rounded-2xl border p-6 text-center space-y-4"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <h2 className="font-display text-2xl font-semibold">
            You scored {score} out of {QUIZ_QUESTIONS.length}
          </h2>
          <button
            type="button"
            onClick={restart}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold min-h-[44px]"
            style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
          >
            <RotateCcw className="w-4 h-4" /> Play Again
          </button>
        </section>
      ) : (
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{ backgroundColor: "var(--gp-surface)", borderColor: "var(--gp-border)" }}
        >
          <div className="text-xs font-semibold uppercase" style={{ color: "var(--gp-gold)" }}>
            Question {index + 1} of {QUIZ_QUESTIONS.length}
          </div>
          <h2 className="font-display text-lg font-semibold">{q.question}</h2>

          <div className="space-y-2">
            {q.options.map((opt, idx) => {
              const isChosen = selected === idx;
              const isCorrect = idx === q.correctIndex;
              let border = "var(--gp-border)";
              if (selected !== null) {
                if (isCorrect) border = "#2E6F40";
                else if (isChosen) border = "var(--gp-wine)";
              }
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => choose(idx)}
                  className="w-full text-left rounded-xl border px-4 py-3 text-sm min-h-[44px]"
                  style={{ backgroundColor: "var(--gp-bg)", borderColor: border }}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className="rounded-xl p-3 text-xs space-y-2" style={{ backgroundColor: "var(--gp-surface-alt)" }}>
              <p>
                <strong>{selected === q.correctIndex ? "Correct!" : "Note:"}</strong> {q.explanation} ({q.reference})
              </p>
              <button
                type="button"
                onClick={next}
                className="px-4 py-2 rounded-lg text-xs font-semibold"
                style={{ backgroundColor: "var(--gp-blue)", color: "#FFF9F0" }}
              >
                {index + 1 >= QUIZ_QUESTIONS.length ? "See Results" : "Next Question"}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
