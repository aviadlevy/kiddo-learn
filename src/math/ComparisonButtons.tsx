import { PRESS } from "./press";
import type { ComparisonExercise } from "./exercise";

type Sign = ComparisonExercise["answer"];
const SIGNS: readonly Sign[] = ["<", "=", ">"];
const KEY = `rounded-2xl bg-card py-6 font-display text-5xl font-bold text-foreground shadow ${PRESS} disabled:opacity-40`;

/**
 * Big `<` `=` `>` buttons for comparing, so the Child never types a symbol.
 * With `shown` set it displays that sign and takes no input (the right answer, revealed).
 */
export default function ComparisonButtons({ onAnswer, shown }: { onAnswer(sign: Sign): void; shown?: Sign }) {
  const locked = shown !== undefined;
  return (
    <div role="group" aria-label="Compare" dir="ltr" className="mx-auto flex w-full max-w-xs flex-col gap-3">
      {locked && (
        <output aria-label="Answer" className="rounded-2xl border-4 border-primary bg-card py-2 text-center font-display text-5xl font-bold text-foreground">
          {shown}
        </output>
      )}
      <div className="grid grid-cols-3 gap-2">
        {SIGNS.map((sign) => (
          <button key={sign} type="button" disabled={locked} onClick={() => onAnswer(sign)} className={KEY}>{sign}</button>
        ))}
      </div>
    </div>
  );
}
