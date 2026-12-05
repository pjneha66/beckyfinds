"use client";

import { useState, type FormEvent } from "react";
import { LocalLink } from "@/lib/navigation";
import { readingPath } from "@/lib/reading-path";

type Answer = { chapter: number; verse: number; sanskrit: string; reflection: string; method: "ai" | "classifier" };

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

  return <section className="mx-auto max-w-2xl space-y-5 p-4">
    <h1 className="text-3xl font-bold">Ask the Gita</h1>
    <p>Share what’s on your mind to find a Bhagavad Gita verse and a short reflection.</p>
    <form className="card space-y-4" onSubmit={ask}>
      <label className="block font-semibold" htmlFor="question">What are you working through?</label>
      <textarea id="question" className="block w-full min-w-0 rounded-xl border border-current/30 bg-background p-3"
        rows={4} minLength={10} maxLength={480} required value={question} onChange={(event) => setQuestion(event.target.value)} />
      <p className="text-sm text-muted">Your question is processed by Moksha Flocks on Cloudflare when you submit. Leave out names and identifying details.</p>
      <button className="btn-primary" type="submit" disabled={pending || question.trim().length < 10}>
        {pending ? "Finding a verse…" : "Find a verse"}
      </button>
    </form>
    {status && <p role="status" className="card">{status}</p>}
    {answer && <article className="card space-y-4" aria-live="polite">
      <h2 className="text-xl font-bold">Bhagavad Gita {answer.chapter}.{answer.verse}</h2>
      <p lang="sa" className="serif-hi whitespace-pre-line text-xl">{answer.sanskrit}</p>
      <div><h3 className="font-semibold">Reflection</h3><p>{answer.reflection}</p></div>
      <p className="text-sm text-muted">{answer.method === "ai" ? "Verse selected with Workers AI." : "Verse selected by the Gita guide."}</p>
      <LocalLink className="btn-outline" href={readingPath("bhagavad-gita", answer.chapter, answer.verse)}>Read this verse in context</LocalLink>
    </article>}
  </section>;
}
