import { describe, expect, it } from "vitest";
import { ALBUMS, albumStart, stickerAt, stickersFor } from "./stickers";

const ids = (childId: string, from: number, count: number) => Array.from({ length: count }, (_, i) => stickerAt(childId, from + i).id);

describe("Stickers", () => {
  it("earns one sticker every 25 correct answers, up to the last album's last sticker", () => {
    expect([0, 24, 25, 49, 50].map(stickersFor)).toEqual([0, 0, 1, 1, 2]);
    expect(stickersFor(1_000_000)).toBe(287);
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
