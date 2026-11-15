import { useState } from "react";
import type { QuotientRemainderExercise } from "./exercise";

type Pair = QuotientRemainderExercise["answer"];
type Box = keyof Pair;
const BOXES: readonly [Box, string][] = [["quotient", "מנה"], ["remainder", "שארית"]];
const MAX_DIGITS = 3;
const KEY = "rounded-2xl bg-card py-4 font-display text-3xl font-bold text-foreground shadow active:scale-95 disabled:opacity-40";

/**
 * Two boxes, quotient (מנה) and remainder (שארית), filled from one on-screen number pad:
 * tap a box, then type into it. With `shown` set it displays that pair and takes no input.
 */
export default function QuotientRemainderPad({ onAnswer, shown }: { onAnswer(pair: Pair): void; shown?: Pair }) {
  const [typed, setTyped] = useState<Record<Box, string>>({ quotient: "", remainder: "" });
  const [active, setActive] = useState<Box>("quotient");
  const locked = shown !== undefined;
  const edit = (change: (t: string) => string) => setTyped((all) => ({ ...all, [active]: change(all[active]) }));
  const type = (digit: string) => edit((t) => (t.length < MAX_DIGITS ? (t === "0" ? digit : t + digit) : t));
  const filled = typed.quotient !== "" && typed.remainder !== "";

  return (
    <div role="group" aria-label="Quotient and remainder" dir="ltr" className="mx-auto flex w-full max-w-xs flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        {BOXES.map(([box, label]) => (
          <div key={box} className="flex flex-col gap-1">
            <span dir="rtl" className="font-display text-xl font-bold text-muted-foreground">{label}</span>
            <button type="button" aria-label={label} aria-pressed={!locked && active === box} disabled={locked} onClick={() => setActive(box)}
              className={`min-h-16 rounded-2xl border-4 bg-card py-2 text-center font-display text-5xl font-bold text-foreground ${!locked && active === box ? "border-primary" : "border-muted"}`}>
              {locked ? shown[box] : typed[box]}
            </button>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" disabled={locked} onClick={() => type(d)} className={KEY}>{d}</button>
        ))}
        <button type="button" aria-label="מחיקה" disabled={locked || !typed[active]} onClick={() => edit((t) => t.slice(0, -1))} className={KEY}>⌫</button>
        <button type="button" disabled={locked} onClick={() => type("0")} className={KEY}>0</button>
        <button type="button" aria-label="בדיקה" disabled={locked || !filled}
          onClick={() => onAnswer({ quotient: Number(typed.quotient), remainder: Number(typed.remainder) })}
          className={`${KEY} bg-primary text-primary-foreground`}>✓</button>
      </div>
    </div>
  );
}
