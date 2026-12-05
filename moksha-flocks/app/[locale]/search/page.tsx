"use client";

import { useState } from "react";
import { LocalLink } from "@/lib/navigation";
import { catalog } from "@/lib/data";
import { readingPath } from "@/lib/reading-path";
import { SCRIPTURES } from "@/lib/content";

const index = Object.entries(catalog).flatMap(([id, chapters]) => {
  const { name, nameNative, shortName } = SCRIPTURES[id];
  return [{ title: name, href: `/read/${id}`, search: `${name} ${nameNative} ${shortName}` },
    ...chapters.map((chapter) => ({
      title: `${shortName} · ${chapter.group} · ${chapter.name}`,
      href: readingPath(id, chapter.id, chapter.first),
      search: `${name} ${nameNative} ${shortName} ${chapter.name} ${chapter.group} chapter ${chapter.id}`,
    }))];
});

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const terms = query.trim().toLowerCase().normalize("NFC").split(/\s+/);
  const matches = index.filter((entry) => terms.every((term) => entry.search.normalize("NFC").toLowerCase().includes(term)));
  return <section className="mx-auto max-w-3xl space-y-4 p-4">
    <h1 className="text-2xl font-bold">Search scriptures</h1>
    <label className="block">Scripture, volume or chapter
      <input className="block w-full min-h-11 rounded-xl border bg-transparent p-2" type="search" value={query}
        onChange={(event) => setQuery(event.target.value)} />
    </label>
    <p role="status">{matches.length} results{matches.length > 40 && " · Showing the first 40"}</p>
    <ul className="space-y-3">{matches.slice(0, 40).map((result) => <li key={result.href}>
      <LocalLink className="card block" href={result.href}>{result.title}</LocalLink>
    </li>)}</ul>
  </section>;
}
