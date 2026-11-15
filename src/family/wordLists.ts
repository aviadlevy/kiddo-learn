/** Word List rules the Family store applies before talking to the server. Pure functions only. */
import type { Membership, WordList } from "./transport";
import { playingChild, shownChild } from "./children";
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

/** The Word Lists with enough Words to be the Active List. */
export const playableLists = (lists: WordList[]) => lists.filter((l) => !tooFewToActivate(l));

/** Whether this device may pick its own Active List: one a Child is playing on, a Play Device or a Parent Device, while their Active List isn't a Locked List. */
export const canPickList = (membership: Membership) => playingChild(membership)?.child.listLocked === false;

/**
 * The id of the Active List on this device (null for All Words): the shown Child's own pick on a device that may pick,
 * while that list is still playable; otherwise the one the Parent chose for the Child it shows.
 */
export function activeListIdOf(membership: Membership): string | null {
  const { child } = shownChild(membership);
  const listId = membership.listPicks?.[child.id];
  const chosen = child.activeListId;
  if (!canPickList(membership) || listId === undefined) return chosen;
  return listId === null || playableLists(membership.state.lists).some((l) => l.id === listId) ? listId : chosen;
}

/** The lists whose Words `relist` changes, each with its new Words (duplicates merged, as a rename onto an existing Word makes them). */
export function relisted(lists: WordList[], relist: (keys: string[]) => string[]): { list: WordList; words: string[] }[] {
  return lists.flatMap((list) => {
    const words = [...new Set(relist(list.words))];
    const same = words.length === list.words.length && words.every((k, i) => k === list.words[i]);
    return same ? [] : [{ list, words }];
  });
}
