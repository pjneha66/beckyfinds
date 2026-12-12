import { describe, expect, it } from "vitest";
import { DAILY_PROMPTS, getDailyPrompt } from "../src/data/prompts";

describe("daily prompts", () => {
  it("returns one prompt from the list for any day", () => {
    const prompt = getDailyPrompt(new Date(2026, 2, 9));
    expect(DAILY_PROMPTS.length).toBeGreaterThanOrEqual(6);
    expect(DAILY_PROMPTS).toContain(prompt);
  });

  it("moves to the next prompt on the next day", () => {
    const first = getDailyPrompt(new Date(2026, 2, 9));
    const second = getDailyPrompt(new Date(2026, 2, 10));
    expect(second).not.toBe(first);
  });
});
