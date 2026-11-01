import type { VocabWord } from "@/data/learningData";

/** One word tesseract recognised in a photo, with its position in pixels. */
export interface OcrWord {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

/** A candidate review row read from photos. */
export interface PhotoRow {
  /** Empty for a Hebrew-only row the Word Bank doesn't know: the Parent fills it in before saving. */
  english: string;
  hebrew: string;
  /** Ticked when it looks like a real Word: it has Hebrew, or the Word Bank knows it. */
  ticked: boolean;
}

const MIN_CONFIDENCE = 60;
const LATIN = /^[A-Za-z]+(?:['’-][A-Za-z]+)*$/;
const HEBREW = /^[א-ת"'׳״]+$/;
const EDGE_PUNCTUATION = /^[^\p{L}]+|[^\p{L}]+$/gu;

type Script = "en" | "he";
interface Token { text: string; script: Script; x0: number; x1: number; y0: number; y1: number }

const key = (english: string) => english.trim().toLowerCase();
const middle = (t: { y0: number; y1: number }) => (t.y0 + t.y1) / 2;

/** Keeps a word only if it's at least two Latin or two Hebrew letters, read with enough confidence. */
function toToken({ text, confidence, bbox }: OcrWord): Token | null {
  const clean = text.replace(EDGE_PUNCTUATION, "");
  if (confidence < MIN_CONFIDENCE || clean.length < 2) return null;
  const script = LATIN.test(clean) ? "en" : HEBREW.test(clean) ? "he" : null;
  return script && { text: clean, script, ...bbox };
}

/** Groups tokens whose vertical middles fall within the row's band. */
function groupRows(tokens: Token[]): Token[][] {
  const rows: Token[][] = [];
  for (const t of [...tokens].sort((a, b) => middle(a) - middle(b))) {
    const row = rows[rows.length - 1];
    const first = row?.[0];
    if (first && Math.abs(middle(t) - middle(first)) < (first.y1 - first.y0) / 2) row.push(t);
    else rows.push([t]);
  }
  return rows;
}

/** Joins same-script neighbours on a row (gap under a word's height) into phrases, in reading order. */
function phrases(row: Token[], script: Script): string[] {
  const words = row.filter((t) => t.script === script).sort((a, b) => a.x0 - b.x0);
  const groups: Token[][] = [];
  for (const t of words) {
    const group = groups[groups.length - 1];
    const prev = group?.[group.length - 1];
    if (prev && t.x0 - prev.x1 < prev.y1 - prev.y0) group.push(t);
    else groups.push([t]);
  }
  return groups.map((g) => (script === "he" ? [...g].reverse() : g).map((t) => t.text).join(" "));
}

/** Rows of one photo: each row's first English phrase takes the row's Hebrew; other English phrases stand alone. */
function readPhoto(words: OcrWord[], bank: VocabWord[]): PhotoRow[] {
  const byEnglish = new Map(bank.map((w) => [key(w.english), w]));
  const byHebrew = new Map(bank.map((w) => [w.hebrew, w]));
  const tokens = words.map(toToken).filter((t): t is Token => t !== null);
  return groupRows(tokens).flatMap((row) => {
    const [english, ...others] = phrases(row, "en");
    const hebrew = phrases(row, "he").join(" ");
    const candidates = english ? [{ english, hebrew }, ...others.map((e) => ({ english: e, hebrew: "" }))]
      // A Hebrew-only row takes its English from the Word Bank; otherwise it's a row to fix, with the English left for the Parent.
      : [{ english: byHebrew.get(hebrew)?.english ?? "", hebrew }];
    return candidates.map(({ english, hebrew }) => {
      const known = byEnglish.get(key(english));
      return known ? { english: known.english, hebrew: known.hebrew, ticked: true } : { english, hebrew, ticked: hebrew !== "" };
    });
  });
}

/** Whether two rows are the same Word: the same English ignoring case or, for rows to fix with no English, the same Hebrew. */
const sameRow = (a: PhotoRow, b: PhotoRow) => (a.english || b.english ? key(a.english) === key(b.english) : a.hebrew === b.hebrew);

/** Adds `incoming` rows to `existing`; a row already there (see sameRow) fills in what's missing instead. */
export function mergeRows(existing: PhotoRow[], incoming: PhotoRow[]): PhotoRow[] {
  return incoming.reduce((rows, row) => {
    const i = rows.findIndex((r) => sameRow(r, row));
    if (i < 0) return [...rows, row];
    const old = rows[i];
    return rows.map((r, j) => (j === i ? { ...old, hebrew: old.hebrew || row.hebrew, ticked: old.ticked || row.ticked } : r));
  }, existing);
}

/** Turns the recognised words of one or more photos into review rows, merging Words that appear in several photos. */
export function photoRows(photos: OcrWord[][], bank: VocabWord[]): PhotoRow[] {
  return photos.reduce<PhotoRow[]>((rows, words) => mergeRows(rows, readPhoto(words, bank)), []);
}
