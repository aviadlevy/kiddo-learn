/** How many Sticker Points each game pays: pure rules (#145). Expert pays as hard. */
import type { Level } from "@/family/rules";
import { localDate } from "@/family/dates";

const hard = (level: Level) => level === "hard" || level === "expert";

/** A Math Exercise right at the first try. */
export const MATH_POINTS = 1;

/** A Spelling Word spelled with no wrong letter. */
export const SPELLING_POINTS: Record<Level, number> = { easy: 3, medium: 4, hard: 5, expert: 5 };

/** A right Reading sentence, or a correct Mock Test Word. */
export const answerPoints = (level: Level) => (hard(level) ? 2 : 1);

/** A finished Match round of `pairs` pairs, made in `moves` pairings (right or wrong). */
export const matchPoints = (level: Level, pairs: number, moves: number) => Math.round(((hard(level) ? 10 : 5) * pairs) / moves);

/**
 * Whether a finished Mock Test on a Word List pays, given that list's latest Result as last synced: only the local day's first finished run does.
 * shortcut: a run finished on another device since the last Family read isn't seen yet, so it can pay twice that day; good enough unless it shows in the data.
 */
export const mockTestPays = (latest: { date: string } | undefined, today: string) => !latest || localDate(new Date(latest.date)) !== today;

/** A finished Memory game. */
export const MEMORY_POINTS = 1;
/** The Clock Lesson, on the local day's first visit. */
export const CLOCK_LESSON_POINTS = 2;
