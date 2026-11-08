/** Stats the Progress page derives on a Parent Device from the Family's read. */
import type { MockTestResult, WordList } from "./transport";

const DAY_MS = 24 * 60 * 60 * 1000;

/** A day on this device's clock, as YYYY-MM-DD. */
export const localDate = (time = new Date()) =>
  [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((n, i) => String(n).padStart(i ? 2 : 4, "0")).join("-");

/** Whole days from `today` to `date`, both YYYY-MM-DD. */
export function daysUntil(date: string, today: string) {
  // UTC on both sides, so a daylight-saving change in between doesn't skew the count.
  const utc = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  return Math.round((utc(date) - utc(today)) / DAY_MS);
}

/** The Word List with the nearest Test Date from `today` on, or null when none is ahead. */
export function nextTestList(lists: WordList[], today: string): WordList | null {
  const ahead = lists.filter((l) => l.testDate !== null && l.testDate >= today);
  return ahead.sort((a, b) => a.testDate!.localeCompare(b.testDate!))[0] ?? null;
}

export type Trend = "up" | "down" | "flat";

/** How the latest Mock Test compares with the one before it, by share of Words right; null with fewer than two. */
export function trendOf(history: MockTestResult[]): Trend | null {
  if (history.length < 2) return null;
  const [before, latest] = history.slice(-2).map((r) => r.score / r.total);
  return latest > before ? "up" : latest < before ? "down" : "flat";
}
