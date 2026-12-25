import { parseSheets, type Franchise, type Row, type Tab } from "./sheets";

// Only the original, explicitly linked tabs are public. Ignore new workbook tabs.
export function readUpdates(seed: Franchise, bytes: ArrayBuffer) {
  const tabs = parseSheets(bytes, seed.id, seed.tabs[0].source);
  return seed.tabs.map((original) => {
    const tab = tabs.find((t) => t.name === original.name);
    if (
      !tab ||
      tab.columns.length !== original.columns.length ||
      (!original.reference &&
        (tab.columns.join("|") !== original.columns.join("|") ||
          !tab.rows.some((r) => !r.heading))) ||
      (original.rows.length && !tab.rows.length)
    )
      throw Error("Check sheet layout or missing data in " + original.name);
    return { ...tab, id: original.id };
  });
}

// Worksheet line numbers shift when rows are inserted. Reuse watched IDs by
// content first, then by title/episode when only metadata changed.
export function keepProgress(previous: Tab, next: Tab) {
  const remaining = new Set(previous.rows);
  const pending = new Set(next.rows);
  const identity = (r: Row) =>
    JSON.stringify(
      next.id.startsWith("mcu-") ? r.cells.slice(0, 3) : r.cells.slice(1, 4),
    );
  for (const key of [(r: Row) => JSON.stringify(r.cells), identity]) {
    const matches = new Map<string, Row[]>();
    for (const row of remaining) {
      const id = key(row);
      if (!matches.has(id)) matches.set(id, []);
      matches.get(id)!.push(row);
    }
    for (const row of pending) {
      const old = matches.get(key(row))?.shift();
      if (!old) continue;
      row.id = old.id;
      remaining.delete(old);
      pending.delete(row);
    }
  }
  for (const row of pending) row.id = crypto.randomUUID();
}
