import { PRESS } from "./press";
import { useState } from "react";
import type { Fraction } from "./exercise";
import { PadKeys, typeDigit } from "./NumberPad";

const MAX_DIGITS = 2;
type Part = "numerator" | "denominator";
const BOX = "min-h-12 w-24 rounded-2xl border-4 bg-card text-center font-display text-4xl low:min-h-10 low:text-3xl font-bold text-foreground disabled:opacity-100";

/**
 * A stacked fraction, numerator over denominator, filled on the number pad: ✓ (or Enter) after the numerator moves to the
 * denominator, and ✓ with the denominator left blank answers a whole number (1 for 9/10 + 1/10). A tap picks a box.
 * With `shown` set it displays that fraction and takes no input (the right answer, revealed).
 */
export default function FractionInput({ onAnswer, shown }: { onAnswer(fraction: Fraction): void; shown?: Fraction }) {
  const [typed, setTyped] = useState<Record<Part, string>>({ numerator: "", denominator: "" });
  const [active, setActive] = useState<Part>("numerator");
  const locked = shown !== undefined;
  const update = (change: (t: string) => string) => setTyped((t) => ({ ...t, [active]: change(t[active]) }));

  const box = (part: Part, label: string) => (
    <button type="button" aria-label={label} aria-pressed={!locked && active === part} disabled={locked} onClick={() => setActive(part)}
      className={`${BOX} ${PRESS} ${!locked && active === part ? "border-primary" : "border-muted"}`}>
      {locked ? shown[part] : typed[part]}
    </button>
  );

  return (
    <div role="group" aria-label="Fraction" dir="ltr" className="mx-auto flex w-full max-w-xs flex-col gap-3">
      <div className="flex flex-col items-center gap-1">
        {box("numerator", "מונה")}
        <div aria-hidden className="h-1.5 w-28 rounded bg-foreground" />
        {box("denominator", "מכנה")}
      </div>
      <PadKeys locked={locked} canDelete={!!typed[active]} canCheck={!!typed.numerator || !!typed.denominator}
        onDigit={(d) => update((t) => typeDigit(t, d, MAX_DIGITS))} onDelete={() => update((t) => t.slice(0, -1))}
        onCheck={() => {
          if (!typed.numerator) setActive("numerator");
          else if (active === "numerator" && !typed.denominator) setActive("denominator");
          else onAnswer({ numerator: Number(typed.numerator), denominator: typed.denominator ? Number(typed.denominator) : 1 });
        }} />
    </div>
  );
}
