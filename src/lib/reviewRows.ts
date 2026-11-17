/** The review screen's rows and the rules for editing and saving them. Pure functions only. */
import type { VocabWord } from "@/data/learningData";
import { isEnglishWord, wordKey } from "@/family/rules";

/** What the Parent sees when a Word's English isn't English. */
export const ENGLISH_ONLY = "האנגלית צריכה להיות באותיות באנגלית בלבד (אפשר רווח, ' או -)";

/** One candidate Word on the review screen. Ticking, typing and photos all produce these. */
export interface ReviewRow {
  id: string;
  /** Empty for a photo row to fix: Hebrew was read with no English beside it. */
  english: string;
  hebrew: string;
  emoji: string;
  category: string;
  ticked: boolean;
  /** The Parent opened the row to edit it, so its fields stay shown. */
  open: boolean;
}

/** A row as shown: ✓ when the Word Bank has its English, otherwise new and to be checked. */
export interface ShownRow extends ReviewRow {
  inBank: boolean;
}

/** A row read from typing or photos. */
export interface IncomingRow {
  english: string;
  hebrew: string;
  ticked: boolean;
}

/** What saving the review does: add the new Words, fix the edited Word Bank Words, and save the list with these Word keys. */
export interface ReviewSave {
  newWords: VocabWord[];
  editedWords: VocabWord[];
  words: string[];
}

const NEW_CATEGORY = "Custom";

let lastId = 0;
// The page's start time keeps ids unique across reloads, since a draft review's rows are restored after one.
const pageStart = Date.now().toString(36);
const newId = () => `row-${pageStart}-${++lastId}`;

const byKey = (bank: VocabWord[]) => new Map(bank.map((w) => [wordKey(w.english), w]));
const cleanEnglish = (english: string) => english.trim().replace(/\s+/g, " ");

const bankRow = (id: string, w: VocabWord, ticked: boolean): ReviewRow =>
  ({ id, english: w.english, hebrew: w.hebrew, emoji: w.emoji, category: w.category, ticked, open: false });

// Typed and photo lines arrive lowercase; built-in Words start with a capital, so new ones should too.
const capitalized = (english: string) => english.charAt(0).toUpperCase() + english.slice(1);

const newRow = (english: string, hebrew: string, ticked: boolean): ReviewRow =>
  ({ id: newId(), english: capitalized(english), hebrew, emoji: "", category: NEW_CATEGORY, ticked, open: true });

/** The rows a review starts with: a list's Words, as found in the Word Bank or new (a list Word the Word Bank lost). */
export function startRows(keys: string[], bank: VocabWord[]): ReviewRow[] {
  const known = byKey(bank);
  return keys.map((key) => {
    const w = known.get(key);
    return w ? bankRow(newId(), w, true) : newRow(key, "", true);
  });
}

/** Every row to show: the review's own rows, then, unticked, each Word Bank Word none of them is. */
export function shownRows(rows: ReviewRow[], bank: VocabWord[]): ShownRow[] {
  const known = byKey(bank);
  const taken = new Set(rows.map((r) => wordKey(r.english)));
  return [
    ...rows.map((r) => ({ ...r, inBank: known.has(wordKey(r.english)) })),
    ...bank.filter((w) => !taken.has(wordKey(w.english))).map((w) => ({ ...bankRow(`bank:${wordKey(w.english)}`, w, false), inBank: true })),
  ];
}

/**
 * Applies a Parent's change to a shown row. Changing its English matches it against the Word Bank again: a Word Bank Word fills in
 * its Hebrew, emoji and category, and another row for the same Word merges into this one.
 */
export function changeRow(rows: ReviewRow[], row: ShownRow, changes: Partial<Omit<ReviewRow, "id">>, bank: VocabWord[]): ReviewRow[] {
  const { inBank: _, ...shown } = row;
  const existing = rows.find((r) => r.id === row.id);
  // A Word Bank row the Parent hasn't touched yet joins the review's own rows.
  const current = existing ?? { ...shown, id: newId() };
  const all = existing ? rows : [...rows, current];
  let next: ReviewRow = { ...current, ...changes };
  if (changes.english === undefined) return all.map((r) => (r.id === current.id ? next : r));

  const key = wordKey(changes.english);
  const known = byKey(bank).get(key);
  if (known) next = { ...next, hebrew: known.hebrew, emoji: known.emoji, category: known.category };
  const same = key ? all.find((r) => r.id !== current.id && wordKey(r.english) === key) : undefined;
  if (same) next = { ...next, ticked: next.ticked || same.ticked };
  return all.filter((r) => r !== same).map((r) => (r.id === current.id ? next : r));
}

/**
 * Adds rows read from typing or photos. One that is already a row (the same English ignoring case or, with no English, the same Hebrew)
 * ticks that row and fills in a missing Hebrew instead. A Word Bank Word comes in with the Word Bank's Hebrew and emoji.
 */
export function addRows(rows: ReviewRow[], incoming: IncomingRow[], bank: VocabWord[]): ReviewRow[] {
  const known = byKey(bank);
  return incoming.reduce((all, row) => {
    const english = cleanEnglish(row.english);
    const key = wordKey(english);
    const i = all.findIndex((r) => (key ? wordKey(r.english) === key : !r.english && r.hebrew === row.hebrew));
    if (i >= 0) return all.map((r, j) => (j === i ? { ...r, ticked: r.ticked || row.ticked, hebrew: r.hebrew || row.hebrew } : r));
    const w = known.get(key);
    return [...all, w ? bankRow(newId(), w, row.ticked) : newRow(english, row.hebrew, row.ticked)];
  }, rows);
}

/** What saving the ticked rows would do, or the message saying what to fix first. */
export function reviewSave(rows: ShownRow[], bank: VocabWord[]): ReviewSave | { problem: string } {
  const ticked = rows.filter((r) => r.ticked).map((r) => ({ ...r, english: cleanEnglish(r.english), hebrew: r.hebrew.trim(), emoji: r.emoji.trim() }));
  if (ticked.some((r) => !r.english)) return { problem: "מלאו אנגלית לכל שורה מסומנת" };
  const known = byKey(bank);
  // Only the rows saving would write: a Word saved before this rule can stay in a list until it's changed.
  const notEnglish = ticked.find((r) => {
    const w = known.get(wordKey(r.english));
    return (!w || w.hebrew !== r.hebrew || w.emoji !== r.emoji) && !isEnglishWord(r.english);
  });
  if (notEnglish) return { problem: `"${notEnglish.english}": ${ENGLISH_ONLY}` };
  if (ticked.some((r) => !r.hebrew)) return { problem: "מלאו עברית לכל מילה מסומנת" };
  const words = [...new Set(ticked.map((r) => wordKey(r.english)))];
  const first = (key: string) => ticked.find((r) => wordKey(r.english) === key)!;
  const toWord = (r: ReviewRow): VocabWord => ({ english: r.english, hebrew: r.hebrew, emoji: r.emoji, category: r.category });
  return {
    words,
    newWords: words.filter((key) => !known.has(key)).map((key) => toWord(first(key))),
    editedWords: words.flatMap((key) => {
      const w = known.get(key);
      const r = first(key);
      return w && (w.hebrew !== r.hebrew || w.emoji !== r.emoji) ? [{ ...w, hebrew: r.hebrew, emoji: r.emoji }] : [];
    }),
  };
}
