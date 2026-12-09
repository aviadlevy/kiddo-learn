import { describe, expect, it } from "vitest";
import { matchPoints } from "./points";

describe("Sticker Points", () => {
  it("pays a Match round round(base × pairs ÷ moves), base 5 on easy/medium and 10 on hard and expert", () => {
    expect([5, 15].map((moves) => [matchPoints("easy", 5, moves), matchPoints("hard", 5, moves)])).toEqual([[5, 10], [2, 3]]);
    expect(matchPoints("medium", 5, 5)).toBe(5);
    expect(matchPoints("expert", 5, 5)).toBe(10);
    expect(matchPoints("easy", 3, 4)).toBe(4);
  });
});
