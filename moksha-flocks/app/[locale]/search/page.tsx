"use client";

import { useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { LocalLink } from "@/lib/navigation";
import { catalog } from "@/lib/data";
import { readingPath } from "@/lib/reading-path";
import { SCRIPTURES } from "@/lib/content";

type FilterKey = "all" | "bhagavad-gita" | "ramayana" | "mahabharata" | "ebooks";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "bhagavad-gita", label: "Gita" },
  { key: "ramayana", label: "Ramayana" },
  { key: "mahabharata", label: "Mahabharata" },
  { key: "ebooks", label: "Ebooks" },
];

const index = Object.entries(catalog).flatMap(([id, chapters]) => {
  const { name, nameNative, shortName, kind } = SCRIPTURES[id];
  return [
    {
      id,
      kind: kind ?? "scripture",
      badge: shortName,
      title: name,
      href: `/read/${id}`,
      search: `${name} ${nameNative ?? ""} ${shortName}`.normalize("NFC").toLowerCase(),
    },
    ...chapters.map((chapter) => ({
      id,
      kind: kind ?? "scripture",
      badge: `${shortName} · ${chapter.group}`,
      title: chapter.name,
      href: readingPath(id, chapter.id, chapter.first),
      search: `${name} ${nameNative ?? ""} ${shortName} ${chapter.name} ${chapter.group} chapter ${chapter.id}`.normalize("NFC").toLowerCase(),
    })),
  ];
});

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const terms = query.trim().toLowerCase().normalize("NFC").split(/\s+/).filter(Boolean);
  const matches = index.filter((entry) => {
    const filterOk =
      filter === "all"
        ? true
        : filter === "ebooks"
          ? entry.kind === "ebook"
          : entry.id === filter;
    return filterOk && terms.every((term) => entry.search.includes(term));
  });

  return (
    <section className="mx-auto max-w-3xl space-y-4 px-3 py-3.5 sm:px-6 sm:py-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Search scriptures</h1>
        <p className="text-xs text-muted sm:text-sm">Find any scripture, volume, canto, or chapter offline.</p>
      </header>

      <div className="space-y-2.5">
        <label className="relative block">
          <span className="sr-only">Scripture, volume or chapter</span>
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            className="field-control pl-10 pr-11"
            type="search"
            placeholder="Search Gita, Sundar Kanda, chapter…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-foreground"
            >
              <X size={16} />
            </button>
          )}
        </label>

        <div className="no-scrollbar -mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 sm:mx-0 sm:flex-wrap sm:gap-2 sm:px-0" role="group" aria-label="Filter by scripture">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={`min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold transition-all active:scale-95 sm:px-3.5 ${
                filter === item.key
                  ? "border-saffron bg-amber-700 text-white"
                  : "border-[var(--border)] bg-[var(--surface)] text-muted hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <p role="status" className="text-xs text-muted tabular-nums">
        {matches.length} results{matches.length > 40 && " · Showing the first 40"}
      </p>

      {matches.length === 0 ? (
        <div className="card py-8 text-center text-sm text-muted">
          No chapters matched &ldquo;{query}&rdquo;. Try another keyword or switch filters.
        </div>
      ) : (
        <ul className="space-y-2">
          {matches.slice(0, 40).map((result) => (
            <li key={result.href}>
              <LocalLink className="card-interactive flex min-h-16 items-center justify-between gap-3 p-3.5" href={result.href}>
                <div className="min-w-0">
                  <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-saffron">
                    {result.badge}
                  </span>
                  <span className="block truncate text-sm font-semibold sm:text-base">{result.title}</span>
                </div>
                <ArrowRight size={15} className="shrink-0 text-muted" />
              </LocalLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
