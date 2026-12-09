/** How many Sticker Points each game pays: pure rules (#145). Expert pays as hard. */
import type { Level } from "@/family/rules";

const hard = (level: Level) => level === "hard" || level === "expert";

/** A Math Exercise right at the first try. */
export const MATH_POINTS = 1;

/** A Spelling Word spelled with no wrong letter. */
export const SPELLING_POINTS: Record<Level, number> = { easy: 3, medium: 4, hard: 5, expert: 5 };

/** A right Reading sentence, or a correct Mock Test Word. */
export const answerPoints = (level: Level) => (hard(level) ? 2 : 1);

/** A finished Match round of `pairs` pairs, made in `moves` pairings (right or wrong). */
export const matchPoints = (level: Level, pairs: number, moves: number) => Math.round(((hard(level) ? 10 : 5) * pairs) / moves);
