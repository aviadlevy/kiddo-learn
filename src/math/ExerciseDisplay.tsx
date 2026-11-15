import type { Exercise, Fraction } from "./exercise";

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
    <svg role="img" aria-label={`${numerator} מתוך ${denominator} חלקים צבועים`} viewBox={`-2 -2 ${denominator * PART + 4} ${PART * 1.5 + 4}`} className="mx-auto h-24 w-full max-w-xs">
      {Array.from({ length: denominator }, (_, i) => (
        <rect key={i} x={i * PART} y={0} width={PART} height={PART * 1.5} data-shaded={i < numerator ? "" : undefined}
          className={`stroke-foreground ${i < numerator ? "fill-primary" : "fill-card"}`} strokeWidth={2} />
      ))}
    </svg>
  );
}

/** A Hebrew word of two letters or more: a story. A lone prefix letter ("3/4 מ-12") stays an equation. */
const STORY = /[א-ת]{2}/;

/**
 * What the Child sees of an Exercise: its shape, if any, then `show`. A Hebrew story reads right to left
 * (its numbers stay LTR by bidi); an equation reads left to right, with fractions stacked.
 */
export default function ExerciseDisplay({ exercise }: { exercise: Exercise }) {
  if (STORY.test(exercise.show)) {
    return <p role="math" aria-label="Exercise" dir="rtl" className="font-display text-2xl font-bold leading-relaxed text-foreground">{exercise.show}</p>;
  }
  const parts = exercise.show.split(/(\d+\/\d+)/);
  return (
    <div role="math" aria-label="Exercise" dir="ltr" className="flex w-full flex-col items-center gap-4 font-display text-6xl font-bold text-foreground">
      {exercise.kind === "fraction" && exercise.shaded && <ShadedShape {...exercise.shaded} />}
      {exercise.show && (
        <p>
          {parts.map((part, i) => {
            const [numerator, denominator] = part.split("/");
            return i % 2 ? <StackedFraction key={i} numerator={numerator} denominator={denominator} /> : part;
          })}
        </p>
      )}
    </div>
  );
}
