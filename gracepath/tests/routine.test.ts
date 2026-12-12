import { describe, expect, it } from "vitest";
import { getLocalDateKey, ROUTINE_ITEMS } from "../src/data/routine";

describe("daily routine", () => {
  it("formats dates using the local calendar day", () => {
    expect(getLocalDateKey(new Date(2025, 2, 9, 23, 30))).toBe("2025-03-09");
  });

  it("provides one consistent set of six neutral routine steps", () => {
    expect(ROUTINE_ITEMS).toHaveLength(6);
    expect(ROUTINE_ITEMS.map((item) => item.id)).toContain("pause");
  });
});
