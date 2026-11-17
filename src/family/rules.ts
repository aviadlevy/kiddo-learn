/** The Family's domain rules, shared by the app and the sync server so both enforce the same numbers. Pure functions only. */
import type { Game, LevelTally, MathActivity } from "../../server/types";

/** The Difficulty levels, easiest first. */
export const LEVELS = ["easy", "medium", "hard", "expert"] as const;
export type Level = (typeof LEVELS)[number];

/** Most Children a Family holds. */
export const MAX_CHILDREN = 8;

/** The school years a Child's Grade can be. */
export const GRADES = [1, 2, 3, 4, 5, 6] as const;
export type Grade = (typeof GRADES)[number];
export const isGrade = (v: unknown): v is Grade => (GRADES as readonly unknown[]).includes(v);

/** A day's Math with nothing counted yet. */
export const emptyMath = (): MathActivity => ({ topics: {}, rounds: {} });

/** Two tallies of answers and correct answers added up; a missing one counts as none. */
export const addTally = (was: LevelTally | undefined, more: LevelTally): LevelTally =>
  ({ answers: (was?.answers ?? 0) + more.answers, correct: (was?.correct ?? 0) + more.correct });

/** Every game whose finished rounds Daily Activity counts. */
export const GAMES: readonly Game[] = ["letters", "vocabulary", "reading", "memory", "match", "spelling", "mockTest"];

/**
 * Most Words a day's Mistakes count; past it, Mistakes on further Words that day aren't counted.
 * Keeps the day's whole tally inside the Daily Activity write's 8 KB request body, even at 40 Words of the longest English and Math on every Topic.
 */
export const MAX_DAY_MISTAKES = 40;

/** Fewest Words a Word List needs to be the Active List. */
export const MIN_ACTIVE_WORDS = 2;

/** Correct answers in a row that stop a Word being Tricky; counting further changes nothing. */
export const TRICKY_CLEARED = 2;

/** Word identity: the English, ignoring case. */
export const wordKey = (english: string) => english.trim().toLowerCase();

/** One Latin word, with an apostrophe or hyphen allowed inside it, e.g. "don't". */
export const LATIN = /^[A-Za-z]+(?:['’-][A-Za-z]+)*$/;
/** Whether a Word's English can be played: Latin words with single spaces between them, e.g. "Ice cream". */
export const isEnglishWord = (english: string) => english.trim().split(/\s+/).every((w) => LATIN.test(w));
/** What the Parent sees when a Word's English isn't English. */
export const ENGLISH_ONLY = "האנגלית צריכה להיות באותיות באנגלית בלבד (אפשר רווח, ' או -)";

/** Whether a Word with this many correct answers since its last Mistake is Tricky; undefined means it never had a Mistake. */
export const isTrickyStreak = (streak: number | undefined) => streak !== undefined && streak < TRICKY_CLEARED;

/**
 * The count a Word keeps when a rename merges `moved` into a Word that has `kept`:
 * the lower one, so a Word Tricky under either name stays Tricky.
 */
export const mergedStreak = (moved: number, kept: number | undefined) => Math.min(moved, kept ?? moved);
