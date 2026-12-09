/** Which Sticker a Child earns when: pure rules. Only the Child's running total of Sticker Points is stored; the rest follows from their id. */
import albums from "./albums.json";
import { seededRandom, seedOf } from "@/lib/seededRandom";
import { shuffleArray } from "@/lib/shuffle";

/** A Sticker on an Album's first page costs this many Points; each later page of that Album costs PAGE_STEP more. */
const FIRST_PAGE_PRICE = 25;
const PAGE_STEP = 5;
export const PAGE_SIZE = 8;

export interface Album {
  id: string;
  /** Hebrew. */
  name: string;
  cover: string;
  /** Every approved sticker, by its art file's name, with its English word. */
  stickers: { id: string; word: string }[];
}

/** The albums, filled in this order. */
export const ALBUMS: readonly Album[] = albums;
export const TOTAL_STICKERS = ALBUMS.reduce((n, a) => n + a.stickers.length, 0);
/** Where each album's stickers start in the Child's count of stickers. */
const STARTS = ALBUMS.map((_, a) => ALBUMS.slice(0, a).reduce((n, b) => n + b.stickers.length, 0));

/** `TOTALS[n]`: the Points that earn the first `n` Stickers. */
const TOTALS = ALBUMS.flatMap((a) => a.stickers.map((_, slot) => FIRST_PAGE_PRICE + PAGE_STEP * Math.floor(slot / PAGE_SIZE)))
  .reduce((totals, price) => [...totals, totals[totals.length - 1] + price], [0]);

/** The Points that earn the first `n` Stickers. */
export const pointsFor = (n: number) => TOTALS[n];

/** The Stickers earned with `points`; none past the last album. */
export const stickersFor = (points: number) => TOTALS.filter((total) => total <= points).length - 1;

/** The Points still needed for the next Sticker; 0 once every album is full. */
export const pointsToNext = (points: number) => {
  const next = stickersFor(points) + 1;
  return next > TOTAL_STICKERS ? 0 : TOTALS[next] - points;
};

export interface PlacedSticker {
  /** Index into ALBUMS. */
  album: number;
  /** Its place in the album, from 0. */
  slot: number;
  id: string;
  word: string;
  shiny: boolean;
}

/** The Child's `n`-th sticker (from 0): each album in an order shuffled by the Child's id, with one shiny sticker per page. */
export function stickerAt(childId: string, n: number): PlacedSticker {
  const album = STARTS.filter((start) => start <= n).length - 1;
  const { id, stickers } = ALBUMS[album];
  const slot = n - STARTS[album];
  const page = Math.floor(slot / PAGE_SIZE);
  const order = shuffleArray(stickers, seededRandom(seedOf(`${childId}:${id}`)));
  const onPage = Math.min(PAGE_SIZE, stickers.length - page * PAGE_SIZE);
  const shinySlot = page * PAGE_SIZE + Math.floor(seededRandom(seedOf(`${childId}:${id}:${page}`))() * onPage);
  return { album, slot, ...order[slot], shiny: slot === shinySlot };
}

/** The first sticker of album `album` in the Child's count. */
export const albumStart = (album: number) => STARTS[album];
