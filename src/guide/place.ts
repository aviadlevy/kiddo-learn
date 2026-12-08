import type { CSSProperties } from "react";

/**
 * Where Pandi stands: on the left (`x` 0) or right (`x` 1) screen edge, `y` running 0–1 from just under the nav bar to the bottom.
 * Kept on the device, one place for every screen.
 */
export type Place = { x: 0 | 1; y: number };

const KEY = "guide-place";
/** His gap from a screen edge, and from the nav bar's bottom, in px. */
export const INSET = 12;
/** On phones he first stands on the start (right) edge, a quarter of the screen up; on wider screens in the bottom start corner. */
export const firstPlace = (width: number): Place => ({ x: 1, y: width < 640 ? 0.75 : 1 });

const isPlace = (p: unknown): p is Place => {
  const { x, y } = (p ?? {}) as Partial<Place>;
  return (x === 0 || x === 1) && typeof y === "number" && y >= 0 && y <= 1;
};

export function loadPlace(): Place {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (isPlace(saved)) return saved;
  } catch {
    // Unreadable: he starts where he first stands.
  }
  return firstPlace(window.innerWidth);
}

export function savePlace(place: Place) {
  try {
    localStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // Not remembered on this device; this visit keeps it.
  }
}

/** The place on the nearer side edge for Pandi let go at `rect`, in a `width`×`height` screen whose nav bar ends at `navBottom`; he keeps his height. The inverse of placeStyle. */
export function nearestPlace(rect: { left: number; top: number; width: number; height: number }, width: number, height: number, navBottom: number): Place {
  const y = (rect.top - navBottom - INSET) / (height - navBottom - 2 * INSET - rect.height);
  return { x: rect.left + rect.width / 2 < width / 2 ? 0 : 1, y: Math.min(1, Math.max(0, y)) };
}

/** How much higher a lifted cheer stands, above a result panel's button (Spelling's מילה הבאה). */
const LIFT = "6.25rem";
/** The tallest he grows (cheering from `sm`, SIZE.react): lifted, his top stays at least this far into his range, so under the nav bar. */
const TALLEST = "10rem";

/**
 * Where Pandi's fixed box stands for `place`: his own size slides him along his range (`translate`), so he stays on screen at any size and grows away from his edge.
 * Lifted, he stands LIFT higher, never above the nav bar.
 */
export function placeStyle({ x, y }: Place, navBottom: number, lifted: boolean): CSSProperties {
  const top = navBottom + INSET;
  const at = `${top}px + ${y} * (100% - ${top + INSET}px)`;
  return {
    left: `calc(${INSET}px + ${x} * (100% - ${2 * INSET}px))`,
    top: lifted ? `max(${at} - ${LIFT}, ${top}px + ${y} * ${TALLEST})` : `calc(${at})`,
    translate: `${-x * 100}% ${-y * 100}%`,
  };
}
