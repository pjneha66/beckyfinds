import MiniSearch from "minisearch";
import { BIBLE_CHAPTERS } from "@/data/bible";
import { PRAYERS } from "@/data/prayers";
import { DAILY_DEVOTIONALS, TOPIC_GUIDES } from "@/data/devotionals";

export interface SearchDocument {
  id: string;
  kind: "verse" | "prayer" | "devotional" | "topic";
  title: string;
  subtitle: string;
  body: string;
  href: string;
  edition?: string;
}

let cachedIndex: MiniSearch<SearchDocument> | null = null;
let cachedDocs: Map<string, SearchDocument> | null = null;

function buildIndex(): { index: MiniSearch<SearchDocument>; docs: Map<string, SearchDocument> } {
  if (cachedIndex && cachedDocs) {
    return { index: cachedIndex, docs: cachedDocs };
  }

  const docsList: SearchDocument[] = [];

  for (const ch of BIBLE_CHAPTERS) {
    for (const v of ch.verses) {
      docsList.push({
        id: `verse:${ch.edition}:${ch.bookId}:${ch.chapter}:${v.verse}`,
        kind: "verse",
        title: `${ch.bookName} ${ch.chapter}:${v.verse}`,
        subtitle: `${ch.edition} • ${ch.testament}`,
        body: v.text,
        href: `/bible?book=${ch.bookId}&chapter=${ch.chapter}&edition=${ch.edition}`,
        edition: ch.edition,
      });
    }
  }

  for (const p of PRAYERS) {
    docsList.push({
      id: `prayer:${p.id}`,
      kind: "prayer",
      title: p.title,
      subtitle: `${p.tradition} • ${p.category}`,
      body: p.text,
      href: "/pray",
    });
  }

  for (const d of DAILY_DEVOTIONALS) {
    docsList.push({
      id: `devotional:${d.id}`,
      kind: "devotional",
      title: d.title,
      subtitle: `${d.reference} • ${d.category}`,
      body: `${d.verseText} ${d.reflection}`,
      href: "/",
    });
  }

  for (const t of TOPIC_GUIDES) {
    docsList.push({
      id: `topic:${t.id}`,
      kind: "topic",
      title: t.topic,
      subtitle: "What does the Bible say?",
      body: `${t.summary} ${t.reflection} ${t.passages.map((p) => `${p.reference} ${p.text}`).join(" ")}`,
      href: "/explore",
    });
  }

  const index = new MiniSearch<SearchDocument>({
    fields: ["title", "body", "subtitle"],
    storeFields: ["id", "kind", "title", "subtitle", "body", "href", "edition"],
    searchOptions: {
      boost: { title: 2 },
      fuzzy: 0.2,
      prefix: true,
    },
  });

  index.addAll(docsList);
  const docs = new Map(docsList.map((d) => [d.id, d]));

  cachedIndex = index;
  cachedDocs = docs;
  return { index, docs };
}

export function searchGracePath(query: string, limit = 15): SearchDocument[] {
  const q = query.trim();
  if (!q) return [];
  const { index, docs } = buildIndex();
  const results = index.search(q).slice(0, limit);
  return results.map((r) => docs.get(r.id)).filter((d): d is SearchDocument => Boolean(d));
}

export function retrieveContextVerses(query: string, limit = 5) {
  const { index, docs } = buildIndex();
  const results = index.search(query.trim());
  const verses: { reference: string; text: string; edition?: string }[] = [];

  for (const r of results) {
    const doc = docs.get(r.id);
    if (doc && doc.kind === "verse") {
      verses.push({
        reference: doc.title,
        text: doc.body,
        edition: doc.edition,
      });
      if (verses.length >= limit) break;
    }
  }
  return verses;
}
