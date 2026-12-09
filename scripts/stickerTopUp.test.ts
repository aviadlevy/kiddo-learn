import { describe, expect, it } from "vitest";
import { TOP_UP_DEVICE, topUp } from "./stickerTopUp";
import { TOTAL_STICKERS, pointsFor, stickersFor } from "../src/stickers/stickers";

describe("the release top-up", () => {
  it("adds the fewest Points that keep the Stickers the old rule gave (one per 25)", () => {
    expect(topUp({ phone: 24 })).toBe(0);
    expect(topUp({ phone: 200 })).toBe(0);
    expect(topUp({ phone: 225 })).toBe(5);
    expect(topUp({ phone: 1250, tablet: 25 })).toBe(pointsFor(51) - 1275);
    for (const total of [0, 24, 25, 199, 226, 1300, 7174, 7175, 9_000]) expect(stickersFor(total + topUp({ phone: total }))).toBe(Math.min(Math.floor(total / 25), TOTAL_STICKERS));
  });

  it("leaves out its own earlier top-up", () => {
    expect(topUp({ phone: 225, [TOP_UP_DEVICE]: 5 })).toBe(5);
  });
});
