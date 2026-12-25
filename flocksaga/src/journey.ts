import type { Tab, Row } from "./sheets";

// Jurassic orders use the same unique titles in different row positions.
export const progressKey = (t: Tab, row: Row) =>
  t.id.startsWith("jurassicworld-")
    ? "jurassicworld:" + row.cells[t.series]
    : t.id + ":" + row.id;

// Regular episode counts for the bundled Arrowverse watch order (TVmaze).
const seriesEpisodes = new Map([
  ["The Flash (1990)", 22],
  ["Birds of Prey (2002 - 2003)", 13],
  ["Smallville (2001 - 2011)", 217],
  ["Superman & Lois (Season 2 - 4)", 38],
]);

export function journey(t: Tab, done: Record<string, boolean>) {
  const duration = t.columns.findIndex(c => /^minutes$/i.test(c));
  const range = t.columns.indexOf("Episode Numbers");
  let minutes = 0, left = 0, missing = 0, estimated = false;
  for (const row of t.rows) {
    if (row.heading || done[progressKey(t, row)]) continue;
    left++;
    const type = row.cells[t.type] || row.kind;
    if (type === "Book" || type === "Comic Book") continue;
    const runtime = Number(row.cells[duration]);
    if (Number.isFinite(runtime) && runtime > 0) {
      minutes += runtime;
      continue;
    }
    let estimate = 0;
    if (type === "Film") estimate = 120;
    if (type === "Clip / short") estimate = 5;
    if (type === "Episode" || type === "TV show") estimate = 42;
    if (type === "Series" || (!type && range >= 0)) {
      const match = row.cells[range]?.match(/^Ep\s*(\d+)(?:\s*[-–]\s*(\d+))?/i);
      const episodes = match
        ? Number(match[2] || match[1]) - Number(match[1]) + 1
        : seriesEpisodes.get(row.cells[t.series]);
      if (episodes && episodes > 0) estimate = episodes * 42;
    }
    if (estimate) estimated = true;
    else missing++;
    minutes += estimate;
  }
  const time = minutes === 0 && missing ? "Unknown" :
    [Math.floor(minutes / 60) + "h", minutes % 60 ? minutes % 60 + "m" : ""].join(" ").trim();
  return { left, time, missing, estimated };
}
