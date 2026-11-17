import { describe, it, expect } from "vitest";
import { fitFontSize } from "./ExerciseDisplay";

const cqw = (size: string) => Number(size.match(/(\d+)cqw/)![1]);

describe("An equation's font size", () => {
  it("is at most text-6xl, and shrinks as a one-line equation grows", () => {
    expect(fitFontSize("6 − 1 = ?")).toMatch(/^min\(3\.75rem, \d+cqw\)$/);
    expect(cqw(fitFontSize("12 × 7 = ?"))).toBeGreaterThan(cqw(fitFontSize("123 × 45 = ?")));
  });

  it("fits a long big-numbers comparison in two lines of half-em characters, not a stack", () => {
    const show = "800,000 + 20,000 + 6,000 + 600 + 40 + 2 ◯ 526,642";
    // Two lines across the box: each character gets at most 2 × 100cqw / length, at half an em wide.
    expect(cqw(fitFontSize(show)) * show.length * 0.5).toBeLessThanOrEqual(200);
  });
});
