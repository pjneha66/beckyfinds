import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import type { Library } from "../src/sheets";
import { parseSheets } from "../src/sheets";

const data: Library = JSON.parse(readFileSync("public/library.json", "utf8"));
for (const f of data.items) {
  test(f.name + " retains every nonblank cell in source order", () => {
    const book = XLSX.read(readFileSync("data-source/" + f.id + ".xlsx"));
    expect(f.tabs).toHaveLength(book.SheetNames.length);
    for (const t of f.tabs) {
      const rows = XLSX.utils.sheet_to_json<string[]>(book.Sheets[t.name], {
        header: 1,
        raw: false,
        blankrows: true,
      });
      const expected = rows.flat().filter(Boolean);
      expect(
        [...t.intro, ...t.columns, ...t.rows.flatMap((r) => r.cells)].filter(
          Boolean,
        ),
      ).toEqual(expected);
      for (const r of t.rows)
        expect(r.cells.filter(Boolean)).toEqual(
          rows[Number(r.id) - 1].filter(Boolean),
        );
    }
  });
}
test("CSV preserves arbitrary columns, quoted text and leading zeroes", () => {
  const [t] = parseSheets(
    new TextEncoder().encode('Track,Side,Custom\n001,A,"one,two"').buffer,
  );
  expect(t.columns).toEqual(["Track", "Side", "Custom"]);
  expect(t.rows[0].cells).toEqual(["001", "A", "one,two"]);
});

import { readUpdates, keepProgress } from "../src/sync";
for (const f of data.items) {
  test(
    f.name +
      " refresh matches the published seed and refuses incomplete exports",
    () => {
      const bytes = new Uint8Array(
        readFileSync("data-source/" + f.id + ".xlsx"),
      ).buffer;
      expect(readUpdates(f, bytes)).toEqual(f.tabs);
      expect(() =>
        readUpdates(f, new TextEncoder().encode("wrong,header\n1,2").buffer),
      ).toThrow();
    },
  );
}
test("refresh keeps watched IDs across inserts, moves and note edits", () => {
  const previous = data.items[0].tabs[1];
  const next = structuredClone(previous);
  const [a, b] = next.rows.filter((r) => !r.heading);
  const ids = [a.id, b.id];
  a.cells[4] = "Updated note";
  next.rows = [{ id: a.id, cells: ["", "New title", "Film", "", ""] }, b, a];
  next.rows.forEach((r, i) => (r.id = String(i + 1)));
  keepProgress(previous, next);
  expect(next.rows.slice(1).map((r) => r.id)).toEqual(ids.reverse());
  expect(ids).not.toContain(next.rows[0].id);
});

import { journey } from "../src/journey";
test("Episode ranges are inclusive and missing counts stay explicit", () => {
  const t = data.items[0].tabs[1];
  const season = t.rows.find(r => r.cells[3] === "Ep 1 - 23")!;
  const unknown = {id:"other", cells:["","Untimed","Series",""]};
  const tab = {...t, rows:[season, unknown]};
  expect(journey(tab, {})).toEqual({time:"16h 6m", estimated:true, left:2, missing:1});
  expect(journey(tab, {[t.id+":"+season.id]:true}).time).toBe("Unknown");
  expect(journey({...t, rows:[]}, {}).time).toBe("0h");
});
