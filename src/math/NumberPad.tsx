import { useState } from "react";

const MAX_DIGITS = 7;
const KEY = "rounded-2xl bg-card py-4 font-display text-3xl font-bold text-foreground shadow active:scale-95 disabled:opacity-40";

/**
 * A big on-screen number pad, so the system keyboard never covers the Exercise.
 * With `shown` set it displays that number and takes no input (the right answer, revealed).
 */
export default function NumberPad({ onAnswer, shown }: { onAnswer(n: number): void; shown?: number }) {
  const [typed, setTyped] = useState("");
  const locked = shown !== undefined;
  const type = (digit: string) => setTyped((t) => (t.length < MAX_DIGITS ? (t === "0" ? digit : t + digit) : t));

  return (
    <div role="group" aria-label="Number pad" dir="ltr" className="mx-auto flex w-full max-w-xs flex-col gap-3">
      <output aria-label="Answer" className="min-h-16 rounded-2xl border-4 border-primary bg-card py-2 text-center font-display text-5xl font-bold text-foreground">
        {locked ? shown : typed}
      </output>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" disabled={locked} onClick={() => type(d)} className={KEY}>{d}</button>
        ))}
        <button type="button" aria-label="מחיקה" disabled={locked || !typed} onClick={() => setTyped((t) => t.slice(0, -1))} className={KEY}>⌫</button>
        <button type="button" disabled={locked} onClick={() => type("0")} className={KEY}>0</button>
        <button type="button" aria-label="בדיקה" disabled={locked || !typed} onClick={() => onAnswer(Number(typed))}
          className={`${KEY} bg-primary text-primary-foreground`}>✓</button>
      </div>
    </div>
  );
}
