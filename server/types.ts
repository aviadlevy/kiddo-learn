/** The Family sync data shapes, shared by the server and the app (ADR 0001). */
import type { Grade, Level } from "../src/family/rules";

export type { Grade, Level };

/** The subset of Workers KV the backend uses. */
export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env {
  FAMILY_KV: KV;
}

/** What Cloudflare passes a Pages Function. */
export type Context = { request: Request; env: Env; params: Record<string, string | string[] | undefined> };

// "child" is the Play Code's role; it keeps the old name for saved-data compatibility.
export type Role = "parent" | "child";

/** The emoji of a Child whose record has none, as every Child from before Children had emoji. */
export const DEFAULT_CHILD_EMOJI = "🧒";

export interface Child {
  id: string;
  nickname: string;
  /** Shown beside the nickname. A record saved without one reads as DEFAULT_CHILD_EMOJI. */
  emoji: string;
  /** School year 1-6, which decides what Math plays; absent until a Parent sets it. */
  grade?: Grade;
  /** The Active List's id, or null for All Words. */
  activeListId: string | null;
  /** Whether the Child must play the Active List; when false the Play Device may pick another Word List. */
  listLocked: boolean;
}

/** A named selection of Words, referred to by their lowercased English. */
export interface WordList {
  id: string;
  name: string;
  /** YYYY-MM-DD, or null. */
  testDate: string | null;
  words: string[];
  updatedAt: string;
}

/** A Word as the Parent saved it. */
export interface Word {
  english: string;
  hebrew: string;
  /** Empty when the Word has no emoji; its Hebrew is then the Clue. */
  emoji: string;
  category: string;
  difficulty?: Level;
}

/** Which part of the Word Bank delta a Word belongs to: a Parent-added Word, or a Parent edit to a built-in Word. */
export type WordKind = "added" | "edits";

/**
 * The Parent's changes on top of the built-in Words, keyed by lowercased English:
 * a Parent-added Word by its own English, an edit by the built-in Word's original English.
 */
export interface FamilyWordBank {
  added: Record<string, Word>;
  edits: Record<string, Word>;
}

/** For each Word with a Mistake, keyed by lowercased English: correct answers in a row since its last Mistake. */
export type Progress = Record<string, number>;

/** The latest Mock Test on a Word List. */
export interface MockTestResult {
  score: number;
  total: number;
  /** When the server saved it, as an ISO time. */
  date: string;
  /** Lowercased English of the Words answered wrong. */
  wrong: string[];
}

export type Game = "letters" | "vocabulary" | "reading" | "memory" | "match" | "spelling" | "mockTest";

/** Answers and correct answers at one Difficulty level. */
export interface LevelTally {
  answers: number;
  correct: number;
}

/** The Child's tally of one local day on the Play Device: always the day's whole totals, never an increment. */
export interface DailyActivity {
  /** Answers and correct answers at each Difficulty level the Child played. */
  levels: Partial<Record<Level, LevelTally>>;
  /** Rounds finished in each game played. */
  rounds: Partial<Record<Game, number>>;
  /** Mistakes on each Word, keyed by its lowercased English. */
  mistakes: Record<string, number>;
  /** Math, absent on a day with none (and from older apps). */
  math?: MathActivity;
}

/** A day's Math in Daily Activity, kept apart from English's per-Difficulty tally. */
export interface MathActivity {
  /** Answers and correct answers per Topic id. */
  topics: Record<string, LevelTally>;
  /** Rounds per Topic id, and Clock Lesson visits under its id. */
  rounds: Record<string, number>;
}

/** One Child as a device sees them in a Family read: their record, progress and Mock Test Results. */
export interface ChildState {
  child: Child;
  /** The Child's progress on every Word they have a Mistake on. */
  progress: Progress;
  /** The latest Mock Test Result of each Word List that has one, keyed by list id. */
  mockTests: Record<string, MockTestResult>;
  /** Each device's running total of the Child's correct answers, keyed by device id: their sum earns Stickers. Absent from older servers. */
  correctTotals?: Record<string, number>;
  /** Parent read only: each Word List's kept Mock Test Results, oldest first, keyed by list id. */
  mockTestHistory?: Record<string, MockTestResult[]>;
  /** Parent read only: the Child's Daily Activity of the kept days, keyed by local date (YYYY-MM-DD). */
  activity?: Record<string, DailyActivity>;
}

/** What a device sees when it reads its Family. */
export interface FamilyState {
  role: Role;
  /** Every Child of the Family, the first Child first. */
  children: ChildState[];
  lists: WordList[];
  wordBank: FamilyWordBank;
}
