"use client";

import { useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { LocalLink } from "@/lib/navigation";
import { readingPath } from "@/lib/reading-path";

type Answer = { chapter: number; verse: number; sanskrit: string; reflection: string; method: "ai" | "classifier" };

const STARTERS = [
  { label: "Exam worry", text: "I worked hard for my goals, but I keep worrying about the results." },
  { label: "Hard decision", text: "I am facing a difficult duty and feel uncertain about what is right." },
  { label: "Inner peace", text: "My mind feels restless today and I want calm clarity." },
];

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<Answer>();
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || question.trim().length < 10) return;
    setPending(true);
    setStatus("");
    setAnswer(undefined);
    try {
      const response = await fetch("/api/ask-gita", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json();
      if (!response.ok) setStatus(data.message ?? "Ask the Gita is temporarily unavailable.");
      else setAnswer(data);
    } catch {
      setStatus("Ask the Gita needs a connection to the live site.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4 px-3 py-3.5 sm:space-y-5 sm:px-6 sm:py-6">
      <header className="space-y-1.5">
        <span className="pill-badge">
          <Sparkles size={13} /> Gita Guide
        </span>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Ask the Gita</h1>
        <p className="text-xs leading-relaxed text-muted sm:text-sm">
          Share what&apos;s on your mind to find a Bhagavad Gita verse and a short reflection.
        </p>
      </header>

      <form className="card space-y-4" onSubmit={ask}>
        <div className="space-y-2">
          <span className="label-small block">Quick topics</span>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
            {STARTERS.map((starter) => (
              <button
                key={starter.label}
                type="button"
                onClick={() => setQuestion(starter.text)}
                className="min-h-10 shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)]/40 px-3 text-xs font-medium text-foreground transition-all hover:border-saffron/60 hover:bg-saffron/10 active:scale-95"
              >
                {starter.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1.5" htmlFor="question">
          <span className="flex items-center justify-between text-sm font-semibold">
            <span>What are you working through?</span>
            <span className="text-[11px] font-normal tabular-nums text-muted">{question.length}/480</span>
          </span>
          <textarea
            id="question"
            className="field-control min-h-[116px] resize-y py-3 leading-relaxed placeholder:font-normal placeholder:text-muted/80"
            rows={4}
            minLength={10}
            maxLength={480}
            required
            placeholder="Describe what is weighing on your mind..."
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
          />
        </label>
        <p className="text-xs leading-relaxed text-muted">
          Your question is processed by Moksha Flocks on Cloudflare when you submit. Leave out names and identifying details.
        </p>
        <button className="btn-primary w-full sm:w-auto" type="submit" disabled={pending || question.trim().length < 10}>
          {pending ? "Finding a verse…" : "Find a verse"}
        </button>
      </form>

      {status && <p role="status" className="card text-sm">{status}</p>}

      {answer && (
        <article className="card space-y-4 border-saffron/40" aria-live="polite">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold sm:text-xl">Bhagavad Gita {answer.chapter}.{answer.verse}</h2>
            <span className="pill-badge text-[10px]">
              {answer.method === "ai" ? "Workers AI" : "Gita Guide"}
            </span>
          </div>
          <p lang="sa" className="serif-hi whitespace-pre-line border-l-2 border-saffron/60 pl-3 text-lg leading-relaxed sm:text-xl">
            {answer.sanskrit.replace(/\n[\t ]*\n+/g, "\n")}
          </p>
          <div className="space-y-1">
            <h3 className="label-small">Reflection</h3>
            <p className="text-sm leading-relaxed sm:text-base">{answer.reflection}</p>
          </div>
          <p className="text-xs text-muted">
            {answer.method === "ai" ? "Verse selected with Workers AI." : "Verse selected by the Gita guide."}
          </p>
          <LocalLink className="btn-outline w-full sm:w-auto" href={readingPath("bhagavad-gita", answer.chapter, answer.verse)}>
            Read this verse in context
          </LocalLink>
        </article>
      )}
    </section>
  );
}
