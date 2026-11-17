/** Stats the Progress page derives on a Parent Device from the Family's read. */
import type { DailyActivity, Game, Level, LevelTally, MockTestResult, WordList } from "./transport";
import { localDate } from "./dates";
import { GAMES, LEVELS, addTally } from "./rules";

const DAY_MS = 24 * 60 * 60 * 1000;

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

/** The `count` local days ending `today` (YYYY-MM-DD), oldest first. */
export function lastDays(today: string, count: number): string[] {
  const [y, m, d] = today.split("-").map(Number);
  // Noon, so a daylight-saving change can't push a day onto its neighbour.
  return Array.from({ length: count }, (_, i) => localDate(new Date(y, m - 1, d - (count - 1 - i), 12)));
}

/** Whether the Child played at all on a day: a finished round or an answer, in English or Math. */
export const playedOn = (day: DailyActivity | undefined) =>
  !!day &&
  [
    ...Object.values(day.rounds),
    ...Object.values(day.levels).map((l) => l?.answers),
    ...Object.values(day.math?.rounds ?? {}),
    ...Object.values(day.math?.topics ?? {}).map((t) => t.answers),
  ].some((n) => (n ?? 0) > 0);

/** The 10 Words (by key) with the most Mistakes over `days`, most first, with their counts. */
export function problemWords(activity: Record<string, DailyActivity>, days: string[]): [string, number][] {
  const totals = new Map<string, number>();
  for (const day of days) for (const [key, n] of Object.entries(activity[day]?.mistakes ?? {})) totals.set(key, (totals.get(key) ?? 0) + n);
  return [...totals].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10);
}

export interface TopicSummary {
  answers: number;
  correct: number;
  rounds: number;
}

/** Each Topic id answered over `days` (so not the Clock Lesson), with its answers, correct answers and rounds; weakest (lowest accuracy) first. */
export function topicSummaries(activity: Record<string, DailyActivity>, days: string[]): [string, TopicSummary][] {
  const totals = new Map<string, TopicSummary>();
  for (const day of days) {
    const math = activity[day]?.math;
    for (const [id, t] of Object.entries(math?.topics ?? {})) {
      const was = totals.get(id) ?? { answers: 0, correct: 0, rounds: 0 };
      totals.set(id, { ...was, ...addTally(was, t) });
    }
    for (const [id, n] of Object.entries(math?.rounds ?? {})) {
      const was = totals.get(id) ?? { answers: 0, correct: 0, rounds: 0 };
      totals.set(id, { ...was, rounds: was.rounds + n });
    }
  }
  const accuracy = (t: TopicSummary) => t.correct / t.answers;
  return [...totals].filter(([, t]) => t.answers > 0).sort((a, b) => accuracy(a[1]) - accuracy(b[1]) || a[0].localeCompare(b[0]));
}

export interface ActivitySummary {
  answers: number;
  correct: number;
  /** Answers and correct answers per level played, easiest first. */
  levels: [Level, LevelTally][];
  /** The level with the most answers, or null with none. */
  mainLevel: Level | null;
  /** The 3 games with the most rounds, most first. */
  topGames: [Game, number][];
}

/** The Daily Activity of `days` added up. */
export function summaryOf(activity: Record<string, DailyActivity>, days: string[]): ActivitySummary {
  const sum = (pick: (day: DailyActivity) => number | undefined) => days.reduce((n, d) => n + (activity[d] ? pick(activity[d]) ?? 0 : 0), 0);
  const levels = LEVELS.map((level): [Level, LevelTally] =>
    [level, { answers: sum((d) => d.levels[level]?.answers), correct: sum((d) => d.levels[level]?.correct) }]).filter(([, l]) => l.answers > 0);
  // A stable sort, so tied games keep their fixed order.
  const topGames = GAMES.map((game): [Game, number] => [game, sum((d) => d.rounds[game])]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return {
    answers: levels.reduce((n, [, l]) => n + l.answers, 0),
    correct: levels.reduce((n, [, l]) => n + l.correct, 0),
    levels,
    mainLevel: [...levels].sort((a, b) => b[1].answers - a[1].answers)[0]?.[0] ?? null,
    topGames,
  };
}
