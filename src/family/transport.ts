import type { VocabWord } from "@/data/learningData";
import type { WordBankDelta, WordWrite } from "./wordBank";
import type { Child, ChildState, DailyActivity, FamilyState, Game, Grade, Level, LevelTally, MockTestResult, Progress, WordList } from "../../server/types";
import { DEFAULT_CHILD_EMOJI } from "../../server/types";
import { isPlainObject } from "@/lib/isPlainObject";
import { isDate } from "./dates";
import { canonicalCode } from "./codes";
import { GAMES, LEVELS, MIN_ACTIVE_WORDS, isGrade } from "./rules";

export type { Child, ChildState, DailyActivity, FamilyState, Game, Level, LevelTally, MockTestResult, Progress, WordList };
export { DEFAULT_CHILD_EMOJI };

/** One local day's Daily Activity of a Child on this device, with its date (YYYY-MM-DD). */
export type DayTally = { date: string } & DailyActivity;

/** A day's tally as a device sends it: with its running total of the Child's correct answers, which earns Stickers. */
export type ActivityWrite = DayTally & { correctTotal?: number };

/** What a Parent sets when adding or editing a Child. */
export interface ChildDraft {
  nickname: string;
  emoji: string;
  /** Left out, the Child's Grade stays as it was. */
  grade?: Grade;
}

/** What a Parent saves for a Word List; the server sets the id of a new list and the updated-at time. */
export interface WordListDraft {
  name: string;
  testDate: string | null;
  /** Lowercased English of each Word. */
  words: string[];
}

/** How this device belongs to a Family: the code it joined with, the last Family state it saw, and the codes it may show. */
export interface Membership {
  code: string;
  state: FamilyState;
  /** The id of the Child playing on this device; null on a Parent Device means the Parent. */
  playingChildId: string | null;
  /** Codes this device can show to join other devices. Only the creating device knows the Play Code (`child`: the old name stays for saved-data compatibility). */
  shareCodes: { parent?: string; child?: string };
  /** The Active List each Child picked on this device (null for All Words), keyed by Child id; a Child without one hasn't picked. */
  listPicks?: Record<string, string | null>;
  /** Each Child's Daily Activity of their latest day on this device, keyed by Child id; the server never sends it back to the Child. */
  tallies?: Record<string, DayTally>;
  /** Each Child's Difficulty on this device, keyed by Child id; a Child without one plays at easy. Never synced. */
  difficulties?: Record<string, Level>;
  /** This device's random id, set when it joins: the server keeps each device's Daily Activity tally apart and sums them. */
  deviceId?: string;
  /** Each Child's running total of correct answers on this device, keyed by Child id: with the other devices' totals, it earns Stickers. */
  ownCorrectTotals?: Record<string, number>;
  /** Stickers each Child earned on this device and hasn't seen yet, by their place in the Child's count, keyed by Child id. */
  unseenStickers?: Record<string, number[]>;
}

/** A new random device id: 16 hex characters, from getRandomValues since randomUUID needs a secure context. */
export const newDeviceId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");

/**
 * Progress this device recorded for a Playing Child but the server hasn't confirmed yet. Each kind of Child-written progress adds a variant.
 * `childId` is the Child it was given for, fixed at answer time, so a later switch of the Playing Child can't move it.
 */
export type ProgressWrite = { childId: string } & ProgressWriteKind;

type ProgressWriteKind =
  | { kind: "word"; word: string; correctStreak: number }
  | ({ kind: "mockTest"; listId: string } & Omit<MockTestResult, "date">)
  /** A day's whole tally, so the queue keeps only the newest per date, with the device's running total of correct answers. */
  | ({ kind: "activity" } & ActivityWrite);

export interface CreatedFamily {
  parentCode: string;
  /** The Play Code; the old name stays for wire compatibility. */
  childCode: string;
  state: FamilyState;
}

/** A Family request failed; the message is shown to the Parent. `status` is the sync API's HTTP status, if it answered. */
export class FamilyError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

const SOMETHING_WENT_WRONG = "משהו השתבש, נסו שוב";

/** Runs a Family command and returns the message to show if it failed, or null. */
export async function familyErrorOf(command: () => Promise<void>): Promise<string | null> {
  try {
    await command();
    return null;
  } catch (e) {
    return e instanceof FamilyError ? e.message : SOMETHING_WENT_WRONG;
  }
}

/** The Family store's connection to where Family data lives. Injected so tests can swap in a fake server. */
export interface FamilyTransport {
  loadWordBank(): WordBankDelta;
  saveWordBank(delta: WordBankDelta): void;
  loadMembership(): Membership | null;
  saveMembership(membership: Membership): void;
  clearMembership(): void;
  /** Creates a Family whose first Child is `firstChild`. */
  createFamily(firstChild: ChildDraft): Promise<CreatedFamily>;
  readFamily(code: string): Promise<FamilyState>;
  /** Adds a Child, last, on All Words and unlocked. Parent Code only. */
  addChild(code: string, draft: ChildDraft): Promise<FamilyState>;
  /** Renames the Child `childId` and sets their emoji and Grade. Parent Code only. */
  updateChild(code: string, childId: string, draft: ChildDraft): Promise<FamilyState>;
  /** Deletes the Child `childId` with all their data; never the last Child. Parent Code only. */
  removeChild(code: string, childId: string): Promise<FamilyState>;
  /** Replaces both codes; the old ones stop working. Parent Code only. */
  resetCodes(code: string): Promise<CreatedFamily>;
  /** Creates a Word List (no `id`) or saves an existing one. */
  saveWordList(code: string, draft: WordListDraft, id?: string): Promise<FamilyState>;
  deleteWordList(code: string, id: string): Promise<FamilyState>;
  /** null makes All Words the Active List of the Child `childId`. Without `locked`, the lock stays as it was. */
  setActiveList(code: string, childId: string, id: string | null, locked?: boolean): Promise<FamilyState>;
  /** Saves or deletes one synced Word Bank entry. */
  writeWord(code: string, write: WordWrite): Promise<FamilyState>;
  /** Moves the Child's progress on a renamed Word to its new name. Parent Device only. */
  moveProgress(code: string, from: string, to: string): Promise<FamilyState>;
  /** Records a Word's correct answers in a row since its last Mistake, for the Child `childId`. Written by a Play Device, or a Parent Device a Child plays on. */
  saveProgress(code: string, childId: string, word: string, correctStreak: number): Promise<void>;
  /** Replaces a Word List's Mock Test Result of the Child `childId`; the server sets its date. Written by a Play Device, or a Parent Device a Child plays on. */
  saveMockTestResult(code: string, childId: string, listId: string, result: Omit<MockTestResult, "date">): Promise<void>;
  /** Sets one local day's whole Daily Activity of the Child `childId`. Written by a Play Device, or a Parent Device a Child plays on. */
  saveActivity(code: string, childId: string, deviceId: string | undefined, tally: ActivityWrite): Promise<void>;
  /** Progress recorded for a Playing Child, waiting to reach the server, oldest first, kept on the device. */
  loadProgressQueue(): ProgressWrite[];
  saveProgressQueue(queue: ProgressWrite[]): void;
  /** A Guest Device's progress, kept on the device. */
  loadGuestProgress(): Progress;
  saveGuestProgress(progress: Progress): void;
}

// Same keys the app used before the Family store, so Words saved on a device keep loading.
const ADDED_KEY = "vocab-custom";
const EDITS_KEY = "vocab-edits";
const MEMBERSHIP_KEY = "family-device";
const GUEST_PROGRESS_KEY = "guest-progress";
const PROGRESS_QUEUE_KEY = "progress-queue";

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

const isWord = (v: unknown): v is VocabWord => {
  const w = v as Partial<VocabWord> | null;
  return typeof w?.english === "string" && w.english.trim() !== ""
    && typeof w.hebrew === "string" && typeof w.emoji === "string" && typeof w.category === "string";
};

const isWordList = (v: unknown): v is WordList => {
  const l = v as Partial<WordList> | null;
  return typeof l?.id === "string" && typeof l.name === "string" && (l.testDate === null || typeof l.testDate === "string")
    && Array.isArray(l.words) && l.words.every((w) => typeof w === "string") && typeof l.updatedAt === "string";
};

/** Keeps only the well-formed Words of a synced Word Bank part. */
const parseWords = (v: unknown): Record<string, VocabWord> =>
  isPlainObject(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, VocabWord] => isWord(e[1]))) : {};

/** Progress read from the server or device storage, keeping only Words with a whole-number count. */
function parseProgress(v: unknown): Progress {
  if (!isPlainObject(v)) return {};
  return Object.fromEntries(Object.entries(v).filter(([, n]) => typeof n === "number" && Number.isInteger(n) && n >= 0)) as Progress;
}

const isMockTestResult = (v: unknown): v is MockTestResult => {
  const r = v as Partial<MockTestResult> | null;
  return Number.isInteger(r?.score) && Number.isInteger(r?.total) && typeof r?.date === "string"
    && Array.isArray(r.wrong) && r.wrong.every((w) => typeof w === "string");
};

const toMockTestResult = (r: MockTestResult): MockTestResult => ({ score: r.score, total: r.total, date: r.date, wrong: r.wrong });

/** Mock Test Results read from the server or device storage, keeping only well-formed ones. */
function parseMockTests(v: unknown): Record<string, MockTestResult> {
  if (!isPlainObject(v)) return {};
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, MockTestResult] => isMockTestResult(e[1]))
    .map(([id, r]: [string, MockTestResult]) => [id, toMockTestResult(r)]));
}

/** Mock Test history read from the server or device storage, keeping only well-formed results. */
function parseMockTestHistory(v: unknown): Record<string, MockTestResult[]> {
  if (!isPlainObject(v)) return {};
  return Object.fromEntries(Object.entries(v).flatMap(([id, results]) =>
    Array.isArray(results) ? [[id, results.filter(isMockTestResult).map(toMockTestResult)]] : []));
}

const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

/** Counts keyed by id, keeping only well-formed ones. */
const parseCounts = (v: unknown): Record<string, number> =>
  isPlainObject(v) ? Object.fromEntries(Object.entries(v).filter((e): e is [string, number] => isCount(e[1]))) : {};

/** A day's Daily Activity read from the server or device storage, keeping only well-formed counts. */
function parseDailyActivity(v: unknown): DailyActivity {
  const raw = isPlainObject(v) ? v : {};
  const levels = isPlainObject(raw.levels) ? raw.levels : {};
  const rounds = isPlainObject(raw.rounds) ? raw.rounds : {};
  const mistakes = isPlainObject(raw.mistakes) ? raw.mistakes : {};
  return {
    levels: Object.fromEntries(LEVELS.flatMap((level) => {
      const counts = levels[level];
      return isPlainObject(counts) && isCount(counts.answers) && isCount(counts.correct) ? [[level, { answers: counts.answers, correct: counts.correct }]] : [];
    })),
    rounds: Object.fromEntries(GAMES.flatMap((game) => (isCount(rounds[game]) ? [[game, rounds[game]]] : []))),
    mistakes: Object.fromEntries(Object.entries(mistakes).filter((e): e is [string, number] => isCount(e[1]))),
    ...(isPlainObject(raw.math) && { math: parseMathActivity(raw.math) }),
  };
}

/** A day's Math, keeping only well-formed counts. */
function parseMathActivity(math: Record<string, unknown>) {
  const topics = isPlainObject(math.topics) ? math.topics : {};
  const rounds = isPlainObject(math.rounds) ? math.rounds : {};
  return {
    topics: Object.fromEntries(Object.entries(topics).flatMap(([id, t]) =>
      isPlainObject(t) && isCount(t.answers) && isCount(t.correct) ? [[id, { answers: t.answers, correct: t.correct }]] : [])),
    rounds: Object.fromEntries(Object.entries(rounds).filter((e): e is [string, number] => isCount(e[1]))),
  };
}

/** Daily Activity keyed by date, read from the server or device storage. */
const parseActivity = (v: unknown): Record<string, DailyActivity> =>
  isPlainObject(v) ? Object.fromEntries(Object.entries(v).filter(([date]) => isDate(date)).map(([date, day]) => [date, parseDailyActivity(day)])) : {};

/** One Child of a Family state, keeping only known fields. Null if it isn't one. */
function parseChildState(v: unknown, role: FamilyState["role"]): ChildState | null {
  const s = (isPlainObject(v) ? v : {}) as Partial<ChildState>;
  const c = s.child as Partial<Child> | undefined;
  if (typeof c?.id !== "string" || typeof c.nickname !== "string") return null;
  return {
    child: { id: c.id, nickname: c.nickname, emoji: typeof c.emoji === "string" && c.emoji ? c.emoji : DEFAULT_CHILD_EMOJI, ...(isGrade(c.grade) && { grade: c.grade }), activeListId: typeof c.activeListId === "string" ? c.activeListId : null, listLocked: c.listLocked === true },
    progress: parseProgress(s.progress),
    mockTests: parseMockTests(s.mockTests),
    correctTotals: parseCounts(s.correctTotals),
    // Only a Parent's read carries history.
    ...(role === "parent" && { mockTestHistory: parseMockTestHistory(s.mockTestHistory), activity: parseActivity(s.activity) }),
  };
}

/** A Family state read from the server or device storage, keeping only known fields. Null if it isn't one. */
function parseFamilyState(v: unknown): FamilyState | null {
  const s = v as Partial<FamilyState> | null;
  if (!(s?.role === "parent" || s?.role === "child")) return null;
  const { role } = s;
  // A state saved by the app before several Children holds its one Child's record, progress and results at the top.
  const children = (Array.isArray(s.children) ? s.children : [s]).map((c: unknown) => parseChildState(c, role));
  if (children.length === 0 || children.includes(null)) return null;
  // States saved before Word Lists have no lists and play All Words.
  const lists = Array.isArray(s.lists) ? s.lists.filter(isWordList) : [];
  // States saved before Word Bank sync have no Parent changes.
  const wordBank = s.wordBank as Partial<FamilyState["wordBank"]> | undefined;
  return {
    role,
    children: children as ChildState[],
    lists: lists.map((l) => ({ id: l.id, name: l.name, testDate: l.testDate, words: l.words, updatedAt: l.updatedAt })),
    wordBank: { added: parseWords(wordBank?.added), edits: parseWords(wordBank?.edits) },
  };
}

/** A queued write as saved: one queued before several Children has no `childId`. */
type SavedProgressWrite = ProgressWriteKind & { childId?: unknown };

const isProgressWrite = (v: unknown): v is SavedProgressWrite => {
  const w = v as { kind?: unknown; word?: unknown; correctStreak?: number; listId?: unknown } | null;
  // The server sets a result's date, so a queued one has none yet.
  if (w?.kind === "mockTest") return typeof w.listId === "string" && isMockTestResult({ ...w, date: "" });
  if (w?.kind === "activity") return isDate((w as { date?: unknown }).date);
  return w?.kind === "word" && typeof w.word === "string" && Number.isInteger(w.correctStreak) && (w.correctStreak ?? -1) >= 0;
};

/** The device's Difficulty on a Guest Device or for the Parent; before several Children, also the Child's on a Play Device. */
export const DEVICE_DIFFICULTY_KEY = "difficulty-level";
export const isLevel = (v: unknown): v is Level => (LEVELS as readonly unknown[]).includes(v);

function parseMembership(v: unknown, deviceDifficulty: string | null): Membership | null {
  const m = v as Partial<Membership> | null;
  const state = parseFamilyState(m?.state);
  if (typeof m?.code !== "string" || !state || !isPlainObject(m.shareCodes)) return null;
  // A membership saved before several Children has no Playing Child: a Play Device was playing as its one Child.
  const playingChildId = typeof m.playingChildId === "string" || m.playingChildId === null ? m.playingChildId : defaultPlayingChildId(state);
  // One saved before kept a single list pick and tally, the Playing Child's.
  const old = m as { listPick?: unknown; activity?: unknown; difficulties?: unknown };
  const ownerId = playingChildId ?? state.children[0].child.id;
  const oldPick = isPlainObject(old.listPick) ? { [ownerId]: old.listPick.listId } : {};
  const oldTally = isPlainObject(old.activity) ? { [ownerId]: old.activity } : {};
  const listPicks = Object.fromEntries(Object.entries({ ...oldPick, ...(isPlainObject(m.listPicks) ? m.listPicks : {}) })
    .filter((e): e is [string, string | null] => e[1] === null || typeof e[1] === "string"));
  const tallies = Object.fromEntries(Object.entries({ ...oldTally, ...(isPlainObject(m.tallies) ? m.tallies : {}) })
    .flatMap(([id, t]) => (isPlainObject(t) && isDate(t.date) ? [[id, { date: t.date, ...parseDailyActivity(t) }]] : [])));
  // It kept the device's Difficulty only, which was the Playing Child's.
  const savedDifficulties = isPlainObject(old.difficulties) ? old.difficulties : isLevel(deviceDifficulty) ? { [ownerId]: deviceDifficulty } : {};
  const difficulties = Object.fromEntries(Object.entries(savedDifficulties).filter((e): e is [string, Level] => isLevel(e[1])));
  const deviceId = typeof m.deviceId === "string" ? m.deviceId : undefined;
  // One joined before codes were canonical kept the code as typed, spaces and all.
  const shareCodes = Object.fromEntries(Object.entries(m.shareCodes).map(([k, c]) => [k, typeof c === "string" ? canonicalCode(c) : c]));
  const unseenStickers = Object.fromEntries(Object.entries(isPlainObject(m.unseenStickers) ? m.unseenStickers : {})
    .flatMap(([id, ns]) => (Array.isArray(ns) ? [[id, ns.filter(isCount)]] : [])));
  return { code: canonicalCode(m.code), state, playingChildId, shareCodes, listPicks, tallies, difficulties, deviceId, ownCorrectTotals: parseCounts(m.ownCorrectTotals), unseenStickers };
}

/**
 * Who plays on a device with no Playing Child yet: on a Play Device the only Child, or nobody while it must ask who's playing;
 * nobody (the Parent) on a Parent Device.
 */
export const defaultPlayingChildId = ({ role, children }: FamilyState) => (role === "child" && children.length === 1 ? children[0].child.id : null);

// Drop malformed entries one by one, so a single bad entry can't wipe the rest on the next save.
const readAdded = (): VocabWord[] => {
  const raw = readJson(ADDED_KEY);
  return Array.isArray(raw) ? raw.filter(isWord) : [];
};
const readEdits = (): Record<string, VocabWord> => parseWords(readJson(EDITS_KEY));

/** Hebrew messages for the sync API's error statuses. */
const HTTP_ERROR_MESSAGES: Record<number, string> = {
  400: "הפרטים לא תקינים",
  401: "הקוד לא נמצא. בדקו אותו ונסו שוב",
  403: "רק מכשיר הורה יכול לשנות את זה",
  404: "לא נמצא, אולי זה נמחק בינתיים",
  409: `רשימה פעילה צריכה לפחות ${MIN_ACTIVE_WORDS} מילים`,
  413: "יותר מדי פריטים, או פרטים ארוכים מדי",
};

type ApiPath = "/api/family" | "/api/family/active" | "/api/family/codes" | "/api/family/progress" | "/api/family/mock-test" | "/api/family/activity" | "/api/family/words" | "/api/family/progress/move" | "/api/family/lists" | `/api/family/lists/${string}` | "/api/family/children" | `/api/family/children/${string}`;

/** Calls the sync API. Paths are fixed literals, so a request can only reach this app's own /api. */
async function requestApi(fetchApi: typeof fetch, method: "GET" | "POST" | "PUT" | "DELETE", path: ApiPath, options: { code?: string; body?: unknown } = {}) {
  let res: Response;
  try {
    res = await fetchApi(path, {
      method,
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.code ? { Authorization: `Bearer ${options.code}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new FamilyError("אין חיבור לשרת. בדקו את האינטרנט ונסו שוב");
  }
  if (!res.ok) throw new FamilyError(HTTP_ERROR_MESSAGES[res.status] ?? SOMETHING_WENT_WRONG, res.status);
  if (res.status === 204) return null;
  try {
    return (await res.json()) as unknown;
  } catch {
    throw new FamilyError(SOMETHING_WENT_WRONG);
  }
}

function familyStateFrom(body: unknown): FamilyState {
  const state = parseFamilyState(body);
  if (!state) throw new FamilyError(SOMETHING_WENT_WRONG);
  return state;
}

/** The new codes and Family state from a create or a code reset. */
function createdFamilyFrom(raw: unknown): CreatedFamily {
  const body = raw as Partial<CreatedFamily> & { family?: unknown };
  if (typeof body.parentCode !== "string" || typeof body.childCode !== "string") throw new FamilyError(SOMETHING_WENT_WRONG);
  return { parentCode: body.parentCode, childCode: body.childCode, state: familyStateFrom(body.family) };
}

// The id is encoded into one path segment of this app's own /api
const listPath = (id: string): ApiPath => `/api/family/lists/${encodeURIComponent(id)}`;
const childPath = (id: string): ApiPath => `/api/family/children/${encodeURIComponent(id)}`;

/** This browser: Words and membership kept on the device, Family requests sent to the sync API through `fetchApi`. */
export function createDeviceTransport(fetchApi: typeof fetch): FamilyTransport {
  return {
    loadWordBank: () => ({
      added: readAdded(),
      edits: readEdits(),
    }),
    saveWordBank: ({ added, edits }) => {
      localStorage.setItem(ADDED_KEY, JSON.stringify(added));
      localStorage.setItem(EDITS_KEY, JSON.stringify(edits));
    },
    loadMembership: () => {
      const membership = parseMembership(readJson(MEMBERSHIP_KEY), localStorage.getItem(DEVICE_DIFFICULTY_KEY));
      if (!membership || membership.deviceId) return membership;
      // One that joined before devices were told apart gets its id now, saved at once so every later load sends the same one.
      const withId = { ...membership, deviceId: newDeviceId() };
      localStorage.setItem(MEMBERSHIP_KEY, JSON.stringify(withId));
      return withId;
    },
    saveMembership: (membership) => localStorage.setItem(MEMBERSHIP_KEY, JSON.stringify(membership)),
    clearMembership: () => localStorage.removeItem(MEMBERSHIP_KEY),
    createFamily: async ({ nickname, emoji, grade }) => createdFamilyFrom(await requestApi(fetchApi, "POST", "/api/family", { body: { nickname, emoji, grade } })),
    addChild: async (code, { nickname, emoji, grade }) => familyStateFrom(await requestApi(fetchApi, "POST", "/api/family/children", { code, body: { nickname, emoji, grade } })),
    updateChild: async (code, childId, { nickname, emoji, grade }) => familyStateFrom(await requestApi(fetchApi, "PUT", childPath(childId), { code, body: { nickname, emoji, grade } })),
    removeChild: async (code, childId) => familyStateFrom(await requestApi(fetchApi, "DELETE", childPath(childId), { code })),
    resetCodes: async (code) => createdFamilyFrom(await requestApi(fetchApi, "POST", "/api/family/codes", { code })),
    readFamily: async (code) => familyStateFrom(await requestApi(fetchApi, "GET", "/api/family", { code })),
    saveWordList: async (code, draft, id) => {
      if (id) return familyStateFrom(await requestApi(fetchApi, "PUT", listPath(id), { code, body: draft }));
      const body = (await requestApi(fetchApi, "POST", "/api/family/lists", { code, body: draft })) as { family?: unknown };
      return familyStateFrom(body.family);
    },
    deleteWordList: async (code, id) => familyStateFrom(await requestApi(fetchApi, "DELETE", listPath(id), { code })),
    setActiveList: async (code, childId, id, locked) => familyStateFrom(await requestApi(fetchApi, "PUT", "/api/family/active", { code, body: { childId, listId: id, locked } })),
    writeWord: async (code, write) => familyStateFrom(await requestApi(fetchApi, "PUT", "/api/family/words", { code, body: write })),
    moveProgress: async (code, from, to) => familyStateFrom(await requestApi(fetchApi, "PUT", "/api/family/progress/move", { code, body: { from, to } })),
    saveProgress: async (code, childId, word, correctStreak) => {
      await requestApi(fetchApi, "PUT", "/api/family/progress", { code, body: { childId, word, correctStreak } });
    },
    saveMockTestResult: async (code, childId, listId, result) => {
      await requestApi(fetchApi, "PUT", "/api/family/mock-test", { code, body: { childId, listId, ...result } });
    },
    saveActivity: async (code, childId, deviceId, tally) => {
      await requestApi(fetchApi, "PUT", "/api/family/activity", { code, body: { deviceId, childId, ...tally } });
    },
    loadGuestProgress: () => parseProgress(readJson(GUEST_PROGRESS_KEY)),
    saveGuestProgress: (progress) => localStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(progress)),
    loadProgressQueue: () => {
      const raw = readJson(PROGRESS_QUEUE_KEY);
      if (!Array.isArray(raw)) return [];
      // A write queued before several Children has no Child id: it was given for the device's one Child, now its first.
      const firstChildId = parseMembership(readJson(MEMBERSHIP_KEY), null)?.state.children[0].child.id;
      return raw.filter(isProgressWrite).flatMap((w): ProgressWrite[] => {
        const childId = typeof w.childId === "string" ? w.childId : firstChildId;
        if (childId === undefined) return [];
        if (w.kind !== "activity") return [{ ...w, childId }];
        return [{ childId, kind: w.kind, date: w.date, ...parseDailyActivity(w), ...(isCount(w.correctTotal) && { correctTotal: w.correctTotal }) }];
      });
    },
    saveProgressQueue: (queue) => localStorage.setItem(PROGRESS_QUEUE_KEY, JSON.stringify(queue)),
  };
}

/** The real device: a Guest Device until it creates or joins a Family. */
export const deviceTransport = createDeviceTransport((input, init) => fetch(input, init));
