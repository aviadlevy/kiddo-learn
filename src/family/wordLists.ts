/** Word List rules the Family store applies before talking to the server. Pure functions only. */
import type { WordList } from "./transport";
import type { BankWord } from "./wordBank";
import { MIN_ACTIVE_WORDS, wordKey } from "./rules";

/** The Words a list plays: its Words found in the Word Bank, or the whole Word Bank for All Words (null). */
export function wordsOf(list: WordList | null, words: BankWord[]): BankWord[] {
  if (!list) return words;
  const byKey = new Map(words.map((w) => [wordKey(w.english), w]));
  // A Word missing from the Word Bank (deleted meanwhile by the other Parent) is skipped.
  return list.words.flatMap((key) => byKey.get(key) ?? []);
}

/** Whether a list has too few Words to be the Active List. */
export const tooFewToActivate = (list: WordList) => list.words.length < MIN_ACTIVE_WORDS;

/** The lists whose Words `relist` changes, each with its new Words (duplicates merged, as a rename onto an existing Word makes them). */
export function relisted(lists: WordList[], relist: (keys: string[]) => string[]): { list: WordList; words: string[] }[] {
  return lists.flatMap((list) => {
    const words = [...new Set(relist(list.words))];
    const same = words.length === list.words.length && words.every((k, i) => k === list.words[i]);
    return same ? [] : [{ list, words }];
  });
}
