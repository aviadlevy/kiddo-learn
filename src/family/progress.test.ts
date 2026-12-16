import { describe, expect, it } from "vitest";
import { earnedPoints, ownTotalsAfterRead } from "./progress";
import type { Membership } from "./transport";

const device = (own: number) => ({ deviceId: "phone", state: { children: [] }, ownCorrectTotals: { jane: own } }) as unknown as Membership;

describe("earnedPoints", () => {
  it("queues every Sticker one payout crosses, in order", () => {
    const after = earnedPoints(device(20), "jane", 40);
    expect(after.ownCorrectTotals).toEqual({ jane: 60 });
    expect(after.unseenStickers).toEqual({ jane: [0, 1] });
  });

  it("leaves the membership as it was for 0 Points", () => {
    const before = device(20);
    expect(earnedPoints(before, "jane", 0)).toBe(before);
  });
});

describe("ownTotalsAfterRead", () => {
  const read = (totals: Record<string, Record<string, number>>) =>
    ({ deviceId: "phone", state: { children: Object.entries(totals).map(([id, correctTotals]) => ({ child: { id }, correctTotals })) } }) as unknown as Membership;

  it("restores a device's lost totals from the server's record of that device", () => {
    const wiped = { ...read({ yair: { phone: 1970, "release-top-up": 4 }, ayala: { phone: 5, tablet: 89 } }), ownCorrectTotals: {} };
    expect(ownTotalsAfterRead(wiped)).toEqual({ yair: 1970, ayala: 5 });
  });

  it("keeps the device's own total where it is ahead of the last send", () => {
    expect(ownTotalsAfterRead({ ...read({ yair: { phone: 100 } }), ownCorrectTotals: { yair: 130 } })).toEqual({ yair: 130 });
  });
});
