import { describe, expect, it } from "vitest";
import { matchPoints, mockTestPays } from "./points";

describe("Sticker Points", () => {
  it("pays a Match round round(base × pairs ÷ moves), base 5 on easy/medium and 10 on hard and expert", () => {
    expect([5, 15].map((moves) => [matchPoints("easy", 5, moves), matchPoints("hard", 5, moves)])).toEqual([[5, 10], [2, 3]]);
    expect(matchPoints("medium", 5, 5)).toBe(5);
    expect(matchPoints("expert", 5, 5)).toBe(10);
    expect(matchPoints("easy", 3, 4)).toBe(4);
  });

  it("pays a Mock Test only when no run on that Word List finished earlier on the same local day", () => {
    const at = (day: number, hour: number) => ({ date: new Date(2026, 11, day, hour, 30).toISOString() });
    expect(mockTestPays(undefined, "2026-12-09")).toBe(true);
    expect(mockTestPays(at(8, 23), "2026-12-09")).toBe(true);
    expect(mockTestPays(at(9, 0), "2026-12-09")).toBe(false);
    expect(mockTestPays(at(9, 23), "2026-12-09")).toBe(false);
  });
});
