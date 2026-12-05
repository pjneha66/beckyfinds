import { describe, expect, it } from "vitest";
import { calculateWesternEaster, STATIONS_OF_THE_CROSS } from "../src/data/calendar";
import { READING_PLANS, WORD_STUDIES, BIBLICAL_LOCATIONS } from "../src/data/study";
import { QUIZ_QUESTIONS, MEMORIZATION_CARDS } from "../src/data/learning";

describe("GracePath Phases 2-4 data & algorithms", () => {
  it("computes Western Easter accurately for known years", () => {
    const e2026 = calculateWesternEaster(2026);
    expect(e2026.getFullYear()).toBe(2026);
    expect(e2026.getMonth()).toBe(3); // April (0-indexed)
    expect(e2026.getDate()).toBe(5);
  });

  it("includes 14 Stations of the Cross, reading plans, word studies, and map locations", () => {
    expect(STATIONS_OF_THE_CROSS).toHaveLength(14);
    expect(READING_PLANS.length).toBeGreaterThanOrEqual(2);
    expect(WORD_STUDIES.length).toBeGreaterThanOrEqual(5);
    expect(BIBLICAL_LOCATIONS.length).toBeGreaterThanOrEqual(6);
    expect(QUIZ_QUESTIONS.length).toBeGreaterThanOrEqual(5);
    expect(MEMORIZATION_CARDS.length).toBeGreaterThanOrEqual(4);
  });
});
