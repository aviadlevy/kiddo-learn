import { describe, expect, it } from "vitest";
import { ALBUMS, albumStart, pointsFor, pointsToNext, stickerAt, stickersFor } from "./stickers";

const ids = (childId: string, from: number, count: number) => Array.from({ length: count }, (_, i) => stickerAt(childId, from + i).id);

describe("Stickers", () => {
  it("prices each Sticker by its Album page: 25 on page 1, then 5 more a page, back to 25 in the next Album", () => {
    const price = (n: number) => pointsFor(n + 1) - pointsFor(n);
    expect([0, 7, 8, 15, 16, 47, 48, 49].map(price)).toEqual([25, 25, 30, 30, 35, 50, 55, 55]);
    expect([albumStart(1), albumStart(1) + 8, albumStart(2)].map(price)).toEqual([25, 30, 25]);
    expect(pointsFor(50)).toBe(1910);
    expect(pointsFor(0)).toBe(0);
  });

  it("turns Points into Stickers, up to the last album's last sticker", () => {
    expect([0, 24, 25, 49, 50, 200, 230, 1909, 1910].map(stickersFor)).toEqual([0, 0, 1, 1, 2, 8, 9, 49, 50]);
    expect(stickersFor(1_000_000)).toBe(287);
  });

  it("says how many Points are left to the next Sticker, and none once every album is full", () => {
    expect([0, 24, 25, 199, 200, 1909, 1910].map(pointsToNext)).toEqual([25, 1, 25, 1, 30, 1, 25]);
    expect(pointsToNext(1_000_000)).toBe(0);
  });

  it("fills the albums in order: Animals, Knights & Princesses, Food, Space, Ocean, Vehicles, each with every approved sticker", () => {
    expect(ALBUMS.map((a) => [a.id, a.stickers.length])).toEqual([["animals", 50], ["knights", 50], ["food", 51], ["space", 45], ["ocean", 45], ["vehicles", 46]]);
    expect(stickerAt("child-1", 49).album).toBe(0);
    expect(stickerAt("child-1", 50)).toMatchObject({ album: 1, slot: 0 });
  });

  it("gives the same Child the same order every time, with no duplicates in an album", () => {
    const animals = ids("child-1", 0, 50);
    expect(ids("child-1", 0, 50)).toEqual(animals);
    expect(new Set(animals)).toEqual(new Set(ALBUMS[0].stickers.map((s) => s.id)));
    expect(ids("child-2", 0, 50)).not.toEqual(animals);
  });

  it("makes one sticker on each page of 8 shiny, the last part-filled page too, the same one every time", () => {
    ALBUMS.forEach((album, a) => {
      const shiny = Array.from({ length: album.stickers.length }, (_, i) => stickerAt("child-1", albumStart(a) + i)).filter((s) => s.shiny);
      expect(shiny.map((s) => Math.floor(s.slot / 8))).toEqual(Array.from({ length: Math.ceil(album.stickers.length / 8) }, (_, p) => p));
    });
    expect(stickerAt("child-1", 3).shiny).toBe(stickerAt("child-1", 3).shiny);
  });
});
