import type { VocabWord } from "@/data/learningData";
import type { WordBankDelta } from "./wordBank";

/** The Family store's connection to where Family data lives. Injected so tests can swap in a fake server. */
export interface FamilyTransport {
  loadWordBank(): WordBankDelta;
  saveWordBank(delta: WordBankDelta): void;
}

// Same keys the app used before the Family store, so Words saved on a device keep loading.
const ADDED_KEY = "vocab-custom";
const EDITS_KEY = "vocab-edits";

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

/** Guest Device: everything stays on this device. */
export const deviceTransport: FamilyTransport = {
  loadWordBank: () => ({
    added: readAdded(),
    edits: readEdits(),
  }),
  saveWordBank: ({ added, edits }) => {
    localStorage.setItem(ADDED_KEY, JSON.stringify(added));
    localStorage.setItem(EDITS_KEY, JSON.stringify(edits));
  },
};
