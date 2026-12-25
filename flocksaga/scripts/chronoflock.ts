import { readFileSync, writeFileSync } from "node:fs";
import { parseSheets } from "../src/sheets";
const items = [
  ["arrow", "Arrowverse", "1UWx3cl1_EeBfgY51mlvRcHSIDzCyO-FD"],
  [
    "mcu",
    "Marvel Cinematic Universe",
    "1gUdR2BpdU02AJKtKp7Z81vFVY8ardqdvbIgBX3kaCPg",
  ],
  ["jurassicworld", "Jurassic World", ""],
].map(([id, name, key]) => {
  const tabs = parseSheets(
    new Uint8Array(readFileSync("data-source/" + id + ".xlsx")).buffer,
    id,
    key ? "https://docs.google.com/spreadsheets/d/" + key + "/edit" : "",
  );
  if (id === "mcu")
    tabs.sort(
      (a, b) =>
        Number(b.columns[1] === "EP. #") - Number(a.columns[1] === "EP. #"),
    );
  console.log(
    tabs.map((t) => [
      t.name,
      t.rows.length,
      t.rows.filter((r) => r.heading).length,
      t.rows.filter((r) => r.kind).length,
    ]),
  );
  return { id, name, tabs };
});
writeFileSync(
  "public/library.json",
  JSON.stringify({ version: "seed", items }),
);

// Keep legacy catalog data out of the reader bundle.
import seed from "../src/data/arrowverse.seed.json";
import posters from "../src/data/posters.json";
const covers = Object.fromEntries(
  seed.works.flatMap((work) => {
    const poster = posters[work.id as keyof typeof posters];
    return poster ? work.titleVariants.map((title) => [title, poster.url]) : [];
  }),
);
writeFileSync("src/data/covers.json", JSON.stringify(covers, null, 2));
