/** Reads and checks what a request sends, so the handlers only ever see well-formed values. */
import { isDate } from "../src/family/dates";
import { GAMES, GRADES, LEVELS, MAX_DAY_MISTAKES, wordKey, isEnglishWord, isGrade, type Grade } from "../src/family/rules";
import { isPlainObject } from "../src/lib/isPlainObject";
import { MATH_ROUND_IDS, TOPIC_IDS } from "../src/math/topicIds";
import type { DailyActivity, Word, WordKind } from "./types";

/** A request the API refuses, with the HTTP status and message to answer with. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export const MAX_BODY_BYTES = 4096;
/** The Daily Activity write's own limit: fits a day's largest tally, 40 Mistakes of the longest Words plus Math on every Topic of every Grade. */
export const MAX_ACTIVITY_BODY_BYTES = 8192;
const MAX_NICKNAME = 30;
const MAX_LIST_NAME = 40;
const MAX_WORD = 60;
export const MAX_LIST_WORDS = 100;
const MAX_HEBREW = 60;
const MAX_EMOJI = 16;
const MAX_CATEGORY = 30;
// A Family read touches every list, Word Bank entry and progress item (plus one Mock Test history per list), so these keep it
// under Workers KV's 1000 operations per request: 2 × 100 + 300 + 400 + a handful. 400 progress Words also covers
// every Word a full Word Bank can hold (the built-in Words plus up to 300 Parent entries).
export const MAX_LISTS = 100;
export const MAX_WORD_BANK_ENTRIES = 300;
export const MAX_PROGRESS_WORDS = 400;
/** Mock Test Results kept per Word List, in one KV item. */
export const MAX_MOCK_TEST_HISTORY = 20;
/** Days of Daily Activity kept, all in one KV item, so a Family read costs one more operation. */
export const MAX_ACTIVITY_DAYS = 90;
/** Devices whose running totals of correct answers a Child keeps: far past a real Family's, only there so the item is bounded. */
export const MAX_CORRECT_TOTAL_DEVICES = 50;
const DEVICE_ID = /^[A-Za-z0-9_-]{1,40}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS_AHEAD = 2;
// Far past any real day's play; only there so a count is bounded.
const MAX_DAILY_COUNT = 100_000;
// Far past every Sticker; only there so the running total is bounded.
const MAX_CORRECT_TOTAL = 100_000_000;

/** Refuses adding one more item to `count` existing ones past `max`. */
export function requireRoom(count: number, max: number, what: string) {
  if (count >= max) throw new HttpError(413, `A Family can have at most ${max} ${what}`);
}

const WORD_KINDS: readonly string[] = ["added", "edits"] satisfies WordKind[];

/** Reads and parses a JSON object body, refusing anything oversized or malformed. */
export async function readBody(request: Request, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  const declared = Number(request.headers.get("Content-Length") ?? 0);
  if (declared > maxBytes) throw new HttpError(413, "Body too large");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new HttpError(413, "Body too large");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, "Body must be JSON");
  }
  if (!isPlainObject(body)) throw new HttpError(400, "Body must be a JSON object");
  return body;
}

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** A whole number from `min` to `max`, or 400. */
export function readInt(raw: unknown, min: number, max: number, field: string): number {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < min || raw > max) {
    throw new HttpError(400, `${field} must be a whole number ${min}-${max}`);
  }
  return raw;
}

/** A Word's key (its lowercased English), or 400. */
export function readWordKey(raw: unknown, field: string): string {
  const key = wordKey(typeof raw === "string" ? raw : "");
  if (!key || key.length > MAX_WORD) throw new HttpError(400, `${field} must be 1-${MAX_WORD} characters`);
  return key;
}

export function readNickname(body: Record<string, unknown>) {
  const nickname = trimmed(body.nickname);
  if (!nickname || nickname.length > MAX_NICKNAME) throw new HttpError(400, `nickname must be 1-${MAX_NICKNAME} characters`);
  return nickname;
}

/** Emoji only: pictographs, joined by zero-width joiners or with skin tones and variation selectors. */
const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f)+$/u;

/** A Child's emoji: one short run of emoji and nothing else, or 400. */
export function readChildEmoji(body: Record<string, unknown>) {
  const emoji = trimmed(body.emoji);
  if (emoji.length > MAX_EMOJI || !EMOJI_ONLY.test(emoji)) throw new HttpError(400, "emoji must be an emoji");
  return emoji;
}

/** A Child's Grade, 1-6, or undefined when the body has none (an older app), or 400. */
export function readGrade(body: Record<string, unknown>): Grade | undefined {
  if (body.grade === undefined) return undefined;
  if (!isGrade(body.grade)) throw new HttpError(400, `grade must be a whole number ${GRADES[0]}-${GRADES[GRADES.length - 1]}`);
  return body.grade;
}

export function readWordListBody(body: Record<string, unknown>) {
  const name = trimmed(body.name);
  if (!name || name.length > MAX_LIST_NAME) throw new HttpError(400, `name must be 1-${MAX_LIST_NAME} characters`);
  const testDate = body.testDate ?? null;
  if (testDate !== null && !isDate(testDate)) {
    throw new HttpError(400, "testDate must be YYYY-MM-DD or null");
  }
  if (!Array.isArray(body.words) || body.words.length > MAX_LIST_WORDS) throw new HttpError(400, `words must be a list of up to ${MAX_LIST_WORDS}`);
  const words = body.words.map((w) => readWordKey(w, "each Word"));
  // Word identity is the lowercased English, so "Dog" and "dog" are one entry.
  return { name, testDate, words: [...new Set(words)] };
}

function readWord(v: unknown): Word {
  const w = isPlainObject(v) ? v : {};
  const english = trimmed(w.english);
  const hebrew = trimmed(w.hebrew);
  const category = trimmed(w.category);
  if (!english || english.length > MAX_WORD) throw new HttpError(400, `english must be 1-${MAX_WORD} characters`);
  if (!isEnglishWord(english)) throw new HttpError(400, "english must be English letters, with a space, ' or - between them");
  if (!hebrew || hebrew.length > MAX_HEBREW) throw new HttpError(400, `hebrew must be 1-${MAX_HEBREW} characters`);
  if (typeof w.emoji !== "string" || w.emoji.length > MAX_EMOJI) throw new HttpError(400, `emoji must be text of up to ${MAX_EMOJI} characters`);
  if (!category || category.length > MAX_CATEGORY) throw new HttpError(400, `category must be 1-${MAX_CATEGORY} characters`);
  if (w.difficulty !== undefined && !(LEVELS as readonly string[]).includes(w.difficulty as string)) throw new HttpError(400, "unknown difficulty");
  const word: Word = { english, hebrew, emoji: w.emoji.trim(), category };
  if (w.difficulty !== undefined) word.difficulty = w.difficulty as Word["difficulty"];
  return word;
}

/** Reads `{kind, key, word}`; a null `word` deletes the entry. A Parent-added Word is keyed by its own lowercased English. */
export function readWordBankWrite(body: Record<string, unknown>) {
  if (typeof body.kind !== "string" || !WORD_KINDS.includes(body.kind)) throw new HttpError(400, `kind must be one of ${WORD_KINDS.join(", ")}`);
  const key = readWordKey(body.key, "key");
  if (key !== body.key) throw new HttpError(400, "key must be lowercased English");
  const word = body.word === null ? null : readWord(body.word);
  if (word && body.kind === "added" && wordKey(word.english) !== key) throw new HttpError(400, "an added Word is keyed by its English");
  return { kind: body.kind as WordKind, key, word };
}

/** A real calendar date as YYYY-MM-DD, or 400. */
function readDate(raw: unknown, field: string): string {
  if (!isDate(raw)) throw new HttpError(400, `${field} must be a date as YYYY-MM-DD`);
  return raw;
}

/** An object whose keys are all among `known`, or 400. */
function readKeyed(raw: unknown, known: readonly string[], field: string): Record<string, unknown> {
  if (!isPlainObject(raw)) throw new HttpError(400, `${field} must be an object`);
  if (!Object.keys(raw).every((k) => known.includes(k))) throw new HttpError(400, `${field} has an unknown key`);
  return raw;
}

/** Reads `{deviceId?, date, levels, rounds, mistakes, math?}`: one device's whole Daily Activity for a local day. No device id is an older app's write. */
export function readDailyActivity(body: Record<string, unknown>): { deviceId?: string; date: string; activity: DailyActivity; correctTotal?: number } {
  if (body.deviceId !== undefined && (typeof body.deviceId !== "string" || !DEVICE_ID.test(body.deviceId))) throw new HttpError(400, "deviceId must be 1-40 letters, digits, - or _");
  const deviceId = body.deviceId as string | undefined;
  const date = readDate(body.date, "date");
  // Two days' slack covers every timezone; a device whose clock is far ahead would leave a day that sorts newest forever.
  if (Date.parse(date) > Date.now() + MAX_DAYS_AHEAD * DAY_MS) throw new HttpError(400, `date must be at most ${MAX_DAYS_AHEAD} days ahead`);
  const levels = readTallies(body.levels, LEVELS, "levels");
  const rounds = readCounts(body.rounds, GAMES, "rounds");
  if (!isPlainObject(body.mistakes)) throw new HttpError(400, "mistakes must be an object");
  const entries = Object.entries(body.mistakes);
  if (entries.length > MAX_DAY_MISTAKES) throw new HttpError(400, `mistakes can count at most ${MAX_DAY_MISTAKES} Words`);
  const mistakes = Object.fromEntries(entries.map(([word, n]) => [readWordKey(word, "each Mistake's Word"), readInt(n, 0, MAX_DAILY_COUNT, "mistakes")]));
  const activity: DailyActivity = { levels, rounds, mistakes };
  if (body.math !== undefined) {
    const math = readKeyed(body.math, ["topics", "rounds"], "math");
    activity.math = { topics: readTallies(math.topics, TOPIC_IDS, "math.topics"), rounds: readCounts(math.rounds, MATH_ROUND_IDS, "math.rounds") };
  }
  // The device's running total of the Child's correct answers, for Stickers; an app from before them sends none.
  const correctTotal = body.correctTotal === undefined ? undefined : readInt(body.correctTotal, 0, MAX_CORRECT_TOTAL, "correctTotal");
  return { deviceId, date, activity, correctTotal };
}

/** Answers and correct answers keyed by `known` keys, or 400. */
const readTallies = (raw: unknown, known: readonly string[], field: string) =>
  Object.fromEntries(Object.entries(readKeyed(raw, known, field)).map(([key, v]) => {
    const counts = isPlainObject(v) ? v : {};
    const answers = readInt(counts.answers, 0, MAX_DAILY_COUNT, `${field}.answers`);
    return [key, { answers, correct: readInt(counts.correct, 0, answers, `${field}.correct`) }];
  }));

/** Counts keyed by `known` keys, or 400. */
const readCounts = (raw: unknown, known: readonly string[], field: string) =>
  Object.fromEntries(Object.entries(readKeyed(raw, known, field)).map(([key, n]) => [key, readInt(n, 0, MAX_DAILY_COUNT, field)]));

/** A list id from the URL; anything that isn't one of ours can't name a list. */
export function readListId(raw: unknown) {
  if (typeof raw !== "string" || !/^[0-9a-z]{8}$/.test(raw)) throw new HttpError(404, "No such Word List");
  return raw;
}
