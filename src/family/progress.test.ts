import { describe, expect, it } from "vitest";
import { earnedPoints } from "./progress";
import type { Membership } from "./transport";

const device = (own: number) => ({ deviceId: "phone", state: { children: [] }, ownCorrectTotals: { noa: own } }) as unknown as Membership;

describe("earnedPoints", () => {
  it("queues every Sticker one payout crosses, in order", () => {
    const after = earnedPoints(device(20), "noa", 40);
    expect(after.ownCorrectTotals).toEqual({ noa: 60 });
    expect(after.unseenStickers).toEqual({ noa: [0, 1] });
  });

  it("leaves the membership as it was for 0 Points", () => {
    const before = device(20);
    expect(earnedPoints(before, "noa", 0)).toBe(before);
  });
});
