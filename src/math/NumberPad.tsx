import { PRESS } from "./press";
import { useState } from "react";

const MAX_DIGITS = 7;
const KEY = `rounded-2xl bg-card py-2 font-display text-3xl low:py-1 low:text-2xl font-bold text-foreground shadow ${PRESS} disabled:opacity-40`;

/** `typed` with `digit` added: a leading 0 is replaced, and at most `max` digits. */
export const typeDigit = (typed: string, digit: string, max = MAX_DIGITS) => (typed.length < max ? (typed === "0" ? digit : typed + digit) : typed);

/** The digit, delete and check keys of a number pad; none when `locked`, so the revealed answer and "הבא" fit on a phone. */
export function PadKeys({ locked, canDelete, canCheck, onDigit, onDelete, onCheck }: {
  locked: boolean; canDelete: boolean; canCheck: boolean; onDigit(digit: string): void; onDelete(): void; onCheck(): void;
}) {
  if (locked) return null;
  return (
    <div className="grid grid-cols-3 gap-2">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
        <button key={d} type="button" onClick={() => onDigit(d)} className={KEY}>{d}</button>
      ))}
      <button type="button" aria-label="מחיקה" disabled={!canDelete} onClick={onDelete} className={KEY}>⌫</button>
      <button type="button" onClick={() => onDigit("0")} className={KEY}>0</button>
      <button type="button" aria-label="בדיקה" disabled={!canCheck} onClick={onCheck}
        className={`${KEY} bg-primary text-primary-foreground`}>✓</button>
    </div>
  );
}

/**
 * A big on-screen number pad, so the system keyboard never covers the Exercise.
 * With `shown` set it displays that number and takes no input (the right answer, revealed).
 */
export default function NumberPad({ onAnswer, shown }: { onAnswer(n: number): void; shown?: number }) {
  const [typed, setTyped] = useState("");
  const locked = shown !== undefined;

  return (
    <div role="group" aria-label="Number pad" dir="ltr" className="mx-auto flex w-full max-w-xs flex-col gap-3">
      <output aria-label="Answer" className="min-h-14 rounded-2xl border-4 border-primary bg-card py-1 text-center font-display text-4xl low:min-h-12 low:text-3xl font-bold text-foreground">
        {locked ? shown : typed}
      </output>
      <PadKeys locked={locked} canDelete={!!typed} canCheck={!!typed}
        onDigit={(d) => setTyped((t) => typeDigit(t, d))} onDelete={() => setTyped((t) => t.slice(0, -1))} onCheck={() => onAnswer(Number(typed))} />
    </div>
  );
}
