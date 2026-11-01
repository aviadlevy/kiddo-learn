import type { VocabWord } from "@/data/learningData";
import type { WordBankDelta } from "./wordBank";
import type { FamilyState } from "../../server/family";

export type { FamilyState };

/** How this device belongs to a Family: the code it joined with, the last Family state it saw, and the codes it may show. */
export interface Membership {
  code: string;
  state: FamilyState;
  /** Codes this device can show to join other devices. Only the creating device knows the Child Code. */
  shareCodes: { parent?: string; child?: string };
}

export interface CreatedFamily {
  parentCode: string;
  childCode: string;
  state: FamilyState;
}

/** A Family request failed; the message is shown to the Parent. */
export class FamilyError extends Error {}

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
  createFamily(nickname: string): Promise<CreatedFamily>;
  readFamily(code: string): Promise<FamilyState>;
}

// Same keys the app used before the Family store, so Words saved on a device keep loading.
const ADDED_KEY = "vocab-custom";
const EDITS_KEY = "vocab-edits";
const MEMBERSHIP_KEY = "family-device";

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

const isFamilyState = (v: unknown): v is FamilyState => {
  const s = v as Partial<FamilyState> | null;
  return (s?.role === "parent" || s?.role === "child")
    && typeof s.child?.id === "string" && typeof s.child.nickname === "string";
};

const isMembership = (v: unknown): v is Membership => {
  const m = v as Partial<Membership> | null;
  return typeof m?.code === "string" && isFamilyState(m.state) && typeof m.shareCodes === "object" && m.shareCodes !== null;
};

// Drop malformed entries one by one, so a single bad entry can't wipe the rest on the next save.
const readAdded = (): VocabWord[] => {
  const raw = readJson(ADDED_KEY);
  return Array.isArray(raw) ? raw.filter(isWord) : [];
};
const readEdits = (): Record<string, VocabWord> => {
  const raw = readJson(EDITS_KEY);
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([, w]) => isWord(w)));
};

/** Hebrew messages for the sync API's error statuses. */
const HTTP_ERROR_MESSAGES: Record<number, string> = {
  400: "הפרטים לא תקינים",
  401: "הקוד לא נמצא. בדקו אותו ונסו שוב",
  413: "הפרטים ארוכים מדי",
};

/** Calls the sync API. Paths are fixed literals, so a request can only reach this app's own /api. */
async function requestApi(fetchApi: typeof fetch, method: "GET" | "POST", path: "/api/family", options: { code?: string; body?: unknown } = {}) {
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
  if (!res.ok) throw new FamilyError(HTTP_ERROR_MESSAGES[res.status] ?? SOMETHING_WENT_WRONG);
  try {
    return (await res.json()) as unknown;
  } catch {
    throw new FamilyError(SOMETHING_WENT_WRONG);
  }
}

function familyStateFrom(body: unknown): FamilyState {
  if (!isFamilyState(body)) throw new FamilyError(SOMETHING_WENT_WRONG);
  return { role: body.role, child: { id: body.child.id, nickname: body.child.nickname } };
}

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
      const raw = readJson(MEMBERSHIP_KEY);
      return isMembership(raw) ? raw : null;
    },
    saveMembership: (membership) => localStorage.setItem(MEMBERSHIP_KEY, JSON.stringify(membership)),
    createFamily: async (nickname) => {
      const body = (await requestApi(fetchApi, "POST", "/api/family", { body: { nickname } })) as Partial<CreatedFamily> & { family?: unknown };
      if (typeof body.parentCode !== "string" || typeof body.childCode !== "string") throw new FamilyError(SOMETHING_WENT_WRONG);
      return { parentCode: body.parentCode, childCode: body.childCode, state: familyStateFrom(body.family) };
    },
    readFamily: async (code) => familyStateFrom(await requestApi(fetchApi, "GET", "/api/family", { code })),
  };
}

/** The real device: a Guest Device until it creates or joins a Family. */
export const deviceTransport = createDeviceTransport((input, init) => fetch(input, init));
