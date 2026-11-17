import { PRESS } from "./press";
import { useState } from "react";
import type { QuotientRemainderExercise } from "./exercise";
import { PadKeys, typeDigit } from "./NumberPad";

type Pair = QuotientRemainderExercise["answer"];
type Box = keyof Pair;
const BOXES: readonly [Box, string][] = [["quotient", "מנה"], ["remainder", "שארית"]];
const MAX_DIGITS = 3;

/**
 * Two boxes, quotient (מנה) then remainder (שארית) in Hebrew reading order, filled from one on-screen number pad:
 * ✓ (or Enter) with a box still empty moves to it, and a tap picks a box. With `shown` set it displays that pair and takes no input.
 */
export default function QuotientRemainderPad({ onAnswer, shown }: { onAnswer(pair: Pair): void; shown?: Pair }) {
  const [typed, setTyped] = useState<Record<Box, string>>({ quotient: "", remainder: "" });
  const [active, setActive] = useState<Box>("quotient");
  const locked = shown !== undefined;
  const edit = (change: (t: string) => string) => setTyped((all) => ({ ...all, [active]: change(all[active]) }));

  return (
    <div role="group" aria-label="Quotient and remainder" dir="ltr" className="mx-auto flex w-full max-w-xs flex-col gap-3">
      <div dir="rtl" className="grid grid-cols-2 gap-2">
        {BOXES.map(([box, label]) => (
          <div key={box} className="flex flex-col gap-1">
            <span dir="rtl" className="font-display text-lg font-bold text-muted-foreground">{label}</span>
            <button type="button" aria-label={label} aria-pressed={!locked && active === box} disabled={locked} onClick={() => setActive(box)}
              className={`min-h-14 rounded-2xl border-4 bg-card py-1 text-center font-display text-4xl low:min-h-12 low:text-3xl font-bold text-foreground ${PRESS} ${!locked && active === box ? "border-primary" : "border-muted"}`}>
              {locked ? shown[box] : typed[box]}
            </button>
          </div>
        ))}
      </div>
      <PadKeys locked={locked} canDelete={!!typed[active]} canCheck={!!typed.quotient || !!typed.remainder}
        onDigit={(d) => edit((t) => typeDigit(t, d, MAX_DIGITS))} onDelete={() => edit((t) => t.slice(0, -1))}
        onCheck={() => {
          const empty = BOXES.find(([box]) => !typed[box]);
          if (empty) setActive(empty[0]);
          else onAnswer({ quotient: Number(typed.quotient), remainder: Number(typed.remainder) });
        }} />
    </div>
  );
}
