import type { VocabWord } from "@/data/learningData";
import type { FamilyWordBank, WordKind } from "../../server/family";
import { FamilyError } from "./transport";

/** Parent changes on top of the built-in Words: Parent-added Words, and edits keyed by the built-in Word's original English. */
export interface WordBankDelta {
  added: VocabWord[];
  edits: Record<string, VocabWord>;
}

export interface BankWord extends VocabWord {
  builtIn: boolean;
}

/** A Word Bank rule forbids the command; the message is shown to the Parent. */
export class WordBankError extends FamilyError {}

/** Word identity: the English, ignoring case. */
export const wordKey = (english: string) => english.trim().toLowerCase();

/** One synced Word Bank entry to save, or to delete when `word` is null. */
export interface WordWrite {
  kind: WordKind;
  key: string;
  word: VocabWord | null;
}

/** A Family's synced Word Bank in the device's form. */
export function fromFamilyWordBank(builtIn: VocabWord[], synced: FamilyWordBank): WordBankDelta {
  const edits: Record<string, VocabWord> = {};
  for (const w of builtIn) {
    const edit = synced.edits[wordKey(w.english)];
    if (edit) edits[w.english] = edit;
  }
  return { added: Object.values(synced.added), edits };
}

const toFamilyWordBank = (delta: WordBankDelta): FamilyWordBank => ({
  added: Object.fromEntries(delta.added.map((w) => [wordKey(w.english), w])),
  edits: Object.fromEntries(Object.entries(delta.edits).map(([english, w]) => [wordKey(english), w])),
});

/** The per-Word writes that turn the synced Word Bank `before` into `after`. */
export function wordWrites(before: WordBankDelta, after: WordBankDelta): WordWrite[] {
  const [from, to] = [toFamilyWordBank(before), toFamilyWordBank(after)];
  return (["added", "edits"] as const).flatMap((kind) =>
    [...new Set([...Object.keys(from[kind]), ...Object.keys(to[kind])])]
      .filter((key) => JSON.stringify(from[kind][key]) !== JSON.stringify(to[kind][key]))
      .map((key) => ({ kind, key, word: to[kind][key] ?? null })));
}
const sameWord = (a: string, b: string) => wordKey(a) === wordKey(b);

interface BankEntry {
  word: VocabWord;
  /** Original English of a built-in Word (its key in `edits`); undefined for a Parent-added Word. */
  builtInEnglish?: string;
}

function bankEntries(builtIn: VocabWord[], delta: WordBankDelta): BankEntry[] {
  const result: BankEntry[] = builtIn.map((w) => ({ word: delta.edits[w.english] ?? w, builtInEnglish: w.english }));
  for (const word of delta.added) {
    // Older saved data could hold the same Word twice; keep the first.
    if (!result.some((e) => sameWord(e.word.english, word.english))) result.push({ word });
  }
  return result;
}

export function wordBank(builtIn: VocabWord[], delta: WordBankDelta): BankWord[] {
  return bankEntries(builtIn, delta).map((e) => ({ ...e.word, builtIn: e.builtInEnglish !== undefined }));
}

const findEntry = (all: BankEntry[], english: string) => all.find((e) => sameWord(e.word.english, english));

const withoutAdded = (delta: WordBankDelta, english: string): WordBankDelta => ({
  ...delta,
  added: delta.added.filter((w) => !sameWord(w.english, english)),
});

function writeEntry(delta: WordBankDelta, entry: BankEntry, word: VocabWord): WordBankDelta {
  if (entry.builtInEnglish) return { ...delta, edits: { ...delta.edits, [entry.builtInEnglish]: word } };
  return { ...delta, added: delta.added.map((w) => (sameWord(w.english, entry.word.english) ? word : w)) };
}

export function addWords(builtIn: VocabWord[], delta: WordBankDelta, words: VocabWord[]): WordBankDelta {
  return words.reduce((current, word) => {
    if (findEntry(bankEntries(builtIn, current), word.english)) {
      throw new WordBankError(`"${word.english}" כבר נמצאת במאגר`);
    }
    return { ...current, added: [...current.added, word] };
  }, delta);
}

/**
 * Saves the Word currently called `previousEnglish`.
 * Renaming onto an existing Word merges the two into one entry. A built-in Word always survives the merge,
 * since built-in Words can't be deleted; otherwise the existing Word survives unchanged.
 */
export function editWord(builtIn: VocabWord[], delta: WordBankDelta, previousEnglish: string, word: VocabWord): WordBankDelta {
  const all = bankEntries(builtIn, delta);
  const source = findEntry(all, previousEnglish);
  if (!source) throw new WordBankError(`"${previousEnglish}" לא נמצאת במאגר`);
  const target = findEntry(all, word.english);
  if (!target || target === source) return writeEntry(delta, source, word);

  if (source.builtInEnglish && target.builtInEnglish) {
    throw new WordBankError(`"${target.word.english}" היא מילה מובנית, אי אפשר לאחד אליה מילה מובנית אחרת`);
  }
  if (source.builtInEnglish) return writeEntry(withoutAdded(delta, target.word.english), source, word);
  return withoutAdded(delta, source.word.english);
}

export function deleteWord(builtIn: VocabWord[], delta: WordBankDelta, english: string): WordBankDelta {
  if (findEntry(bankEntries(builtIn, delta), english)?.builtInEnglish) {
    throw new WordBankError(`"${english}" היא מילה מובנית ואי אפשר למחוק אותה`);
  }
  return withoutAdded(delta, english);
}
