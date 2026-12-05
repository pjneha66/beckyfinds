import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { catalog } from "../lib/data";
import { readingPath } from "../lib/reading-path";
import { localDate } from "../lib/local-date";

describe("edition catalog", () => {
  it("contains the full imported Gita and all epic corpus chapters", () => {
    expect(catalog["bhagavad-gita"]).toHaveLength(18);
    expect(catalog["bhagavad-gita"].reduce((total, chapter) => total + chapter.count, 0)).toBe(701);
    expect(catalog.ramayana).toHaveLength(642);
    expect(catalog.mahabharata).toHaveLength(2110);
  });

  it("loads the authentic verse behind the featured link", async () => {
    const file = await readFile("public/content/bhagavad-gita/2.json", "utf8");
    const chapter = JSON.parse(file);
    expect(chapter.verses.find((verse: { verseNumber: number }) => verse.verseNumber === 47).sanskrit)
      .toContain("कर्मण्येवाधिकारस्ते");
  });

  it("keeps chapter and passage identifiers separate in permalinks", () => {
    expect(readingPath("mahabharata", "vol-ix-12", 8)).toBe("/read/mahabharata/?chapter=vol-ix-12&verse=8");
  });

  it("uses the device calendar day for local activity", () => {
    expect(localDate(new Date(2026, 11, 5, 0, 30))).toBe("2026-12-05");
  });

  it("includes full-chapter public domain ebooks", async () => {
    expect(catalog["song-celestial"]).toHaveLength(18);
    expect(catalog.dhammapada).toHaveLength(26);
    expect(catalog["yoga-sutras"]).toHaveLength(4);
    expect(catalog.upanishads).toHaveLength(3);
    expect(catalog["mahabharata-english"]).toHaveLength(12);
    expect(catalog["ramayana-english"]).toHaveLength(493);

    const dhammapadaCh1 = JSON.parse(await readFile("public/content/dhammapada/1.json", "utf8"));
    expect(dhammapadaCh1.verses.length).toBe(20);
    expect(dhammapadaCh1.verses[0].translation.en.length).toBeGreaterThan(20);
  });
});
