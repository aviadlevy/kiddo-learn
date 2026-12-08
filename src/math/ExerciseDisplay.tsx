import type { Exercise, Fraction } from "./exercise";
import { emojify } from "@/components/Emoji";

/** A fraction stacked as school writes it; the hidden "/" keeps its text "3/4" for screen readers and copy. */
function StackedFraction({ numerator, denominator }: { numerator: number | string; denominator: number | string }) {
  return (
    <span className="mx-1 inline-flex flex-col items-center align-middle text-[0.6em] leading-tight">
      <span>{numerator}</span>
      <span className="sr-only">/</span>
      <span className="w-full border-t-4 border-current px-1">{denominator}</span>
    </span>
  );
}

const PART = 40;

/** A strip split into `denominator` equal parts, the first `numerator` shaded. */
function ShadedShape({ numerator, denominator }: Fraction) {
  return (
    <svg role="img" aria-label={`${numerator} מתוך ${denominator} חלקים צבועים`} viewBox={`-2 -2 ${denominator * PART + 4} ${PART * 1.5 + 4}`} className="mx-auto h-16 w-full max-w-xs low:h-12">
      {Array.from({ length: denominator }, (_, i) => (
        <rect key={i} x={i * PART} y={0} width={PART} height={PART * 1.5} data-shaded={i < numerator ? "" : undefined}
          className={`stroke-foreground ${i < numerator ? "fill-primary" : "fill-card"}`} strokeWidth={2} />
      ))}
    </svg>
  );
}

/** Most characters an equation shows on one line; a longer one takes two. */
const ONE_LINE = 14;

/**
 * The font size that fits `show` across its box (in `cqw`, of a size container) on one line, or two balanced
 * lines when long, so a long equation shrinks instead of wrapping into a stack; at most text-6xl.
 * A display-font character is under half an em wide (0.45em measured); 95 leaves room for uneven line breaks.
 */
export const fitFontSize = (show: string) => {
  const lines = show.length > ONE_LINE ? 2 : 1;
  return `min(3.75rem, ${Math.floor((95 * 2 * lines) / show.length)}cqw)`;
};

/** A Hebrew word of two letters or more: a story. A lone prefix letter ("3/4 מ-12") stays an equation. */
const STORY = /[א-ת]{2}/;

/**
 * What the Child sees of an Exercise: its shape, if any, then `show`. A Hebrew story reads right to left
 * (its numbers stay LTR by bidi); an equation reads left to right, with fractions stacked.
 */
export default function ExerciseDisplay({ exercise }: { exercise: Exercise }) {
  if (STORY.test(exercise.show)) {
    return <p role="math" aria-label="תרגיל" dir="rtl" className="font-display text-xl font-bold leading-snug text-foreground sm:text-2xl short:text-xl">{exercise.show}</p>;
  }
  const parts = exercise.show.split(/(\d+\/\d+)/);
  return (
    <div role="math" aria-label="תרגיל" dir="ltr" className="flex w-full flex-col items-center gap-2 font-display text-6xl font-bold text-foreground [container-type:inline-size]">
      {exercise.kind === "fraction" && exercise.shaded && <ShadedShape {...exercise.shaded} />}
      {exercise.show && (
        <p style={{ fontSize: fitFontSize(exercise.show) }} className={exercise.show.length > ONE_LINE ? "text-balance" : "text-nowrap"}>
          {parts.map((part, i) => {
            const [numerator, denominator] = part.split("/");
            return i % 2 ? <StackedFraction key={i} numerator={numerator} denominator={denominator} /> : emojify(part);
          })}
        </p>
      )}
    </div>
  );
}
