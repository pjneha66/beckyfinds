import { describe, expect, it } from "vitest";
import { getChapter, BIBLE_EDITIONS } from "../src/data/bible";
import { retrieveContextVerses, searchGracePath } from "../src/lib/search";
import { ROSARY_MYSTERY_SETS } from "../src/data/rosary";

describe("GracePath core data & search", () => {
  it("loads verified WEB and KJV Psalm 23 passages", () => {
    const web = getChapter("psalms", 23, "WEB");
    const kjv = getChapter("psalms", 23, "KJV");
    expect(web?.verses[0].text).toContain("Yahweh is my shepherd");
    expect(kjv?.verses[0].text).toContain("The LORD is my shepherd");
    expect(BIBLE_EDITIONS.length).toBe(2);
  });

  it("retrieves relevant scripture passages for RAG & search", () => {
    const results = searchGracePath("shepherd");
    expect(results.length).toBeGreaterThan(0);
    const context = retrieveContextVerses("anxious peace Philippians", 3);
    expect(context.some((v) => v.reference.includes("Philippians 4"))).toBe(true);
  });

  it("includes all four Rosary mystery sets with 5 mysteries each", () => {
    expect(ROSARY_MYSTERY_SETS).toHaveLength(4);
    for (const set of ROSARY_MYSTERY_SETS) {
      expect(set.mysteries).toHaveLength(5);
    }
  });
});
