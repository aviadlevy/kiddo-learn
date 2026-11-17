import { PRESS } from "./press";
import { useEffect, useRef, useState } from "react";
import { formatNumber } from "./exercise";

const MAX_DIGITS = 7;
const KEY = `rounded-2xl bg-card py-2 font-display text-3xl low:py-1 low:text-2xl font-bold text-foreground shadow ${PRESS} disabled:opacity-40`;

/** `typed` with `digit` added: a leading 0 is replaced, and at most `max` digits. */
export const typeDigit = (typed: string, digit: string, max = MAX_DIGITS) => (typed.length < max ? (typed === "0" ? digit : typed + digit) : typed);

/**
 * The digit, delete and check keys of a number pad, also on a physical keyboard: digits and Backspace anywhere but a text
 * field, Enter with nothing focused or a pad key focused (elsewhere it keeps its own job: a link, 🔊, picking a box).
 * None when `locked`, so the revealed answer and "הבא" fit on a phone.
 */
export function PadKeys({ locked, canDelete, canCheck, onDigit, onDelete, onCheck }: {
  locked: boolean; canDelete: boolean; canCheck: boolean; onDigit(digit: string): void; onDelete(): void; onCheck(): void;
}) {
  const keys = useRef<HTMLDivElement>(null);
  // Re-subscribed each render, so a key acts on what the pad shows now.
  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      // A held key repeats: one press is one digit, and Enter can't run on into a second ✓.
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement;
      if (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (/^\d$/.test(e.key)) onDigit(e.key);
      else if (e.key === "Backspace") { if (canDelete) onDelete(); }
      else if (e.key === "Enter" && (target === document.body || keys.current?.contains(target))) { if (canCheck) onCheck(); }
      else return;
      // Enter on a focused pad key would also press it.
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  if (locked) return null;
  return (
    <div ref={keys} className="grid grid-cols-3 gap-2">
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
        {locked ? formatNumber(shown) : typed && formatNumber(Number(typed))}
      </output>
      <PadKeys locked={locked} canDelete={!!typed} canCheck={!!typed}
        onDigit={(d) => setTyped((t) => typeDigit(t, d))} onDelete={() => setTyped((t) => t.slice(0, -1))} onCheck={() => onAnswer(Number(typed))} />
    </div>
  );
}
