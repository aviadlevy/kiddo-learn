/** A random source like Math.random: a number in [0, 1). Generators take it so tests can seed it. */
export type Random = () => number;

/** A whole number from `min` to `max`, both included. */
export const randomInt = (random: Random, min: number, max: number) => min + Math.floor(random() * (max - min + 1));

/** A number as workbooks print it, with thousands separators: 1257324 → "1,257,324". */
export const formatNumber = (n: number) => n.toLocaleString("en-US");

/** One of `items`. */
export const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];

interface ExerciseBase {
  /** What the Child sees, written left to right as in the workbook, e.g. "3 + 4 = ?". */
  show: string;
  /** A short Hebrew instruction shown above `show` when it alone can't say what to do, e.g. "עגלו למאות". */
  prompt?: string;
  /** The Hebrew sentence read aloud: digits stay digits, operators become words. */
  spoken: string;
  /** A clock face at this whole hour (1-12), shown with the Exercise. */
  clock?: number;
}

/** An Exercise answered on the number pad. */
export interface NumberExercise extends ExerciseBase {
  kind: "number";
  answer: number;
}

/** An Exercise answered by tapping one of a few choices (e.g. clock times "3:00"). */
export interface ChoiceExercise extends ExerciseBase {
  kind: "choice";
  choices: string[];
  answer: string;
}

/** An Exercise comparing two sides, answered with the `<` `=` `>` buttons; `show` marks the gap with ◯. */
export interface ComparisonExercise extends ExerciseBase {
  kind: "comparison";
  answer: "<" | "=" | ">";
}

/** A division answered with two boxes, the quotient (מנה) and the remainder (שארית). */
export interface QuotientRemainderExercise extends ExerciseBase {
  kind: "quotient-remainder";
  answer: { quotient: number; remainder: number };
}

/**
 * One Math question, by answer kind. A new kind (fraction)
 * adds its interface to this union, a case to `isCorrect`, and an input to AnswerInput.
 */
export type Exercise = NumberExercise | ComparisonExercise | ChoiceExercise | QuotientRemainderExercise;
export type AnswerKind = Exercise["kind"];
/** What a Child answers to an Exercise of kind K. */
export type Given<K extends AnswerKind = AnswerKind> = Extract<Exercise, { kind: K }>["answer"];

/** Whether `given` answers `exercise`. */
export function isCorrect(exercise: Exercise, given: Given): boolean {
  switch (exercise.kind) {
    case "number":
    case "choice":
    case "comparison":
      return given === exercise.answer;
    case "quotient-remainder": {
      const g = given as Given<"quotient-remainder">;
      return g.quotient === exercise.answer.quotient && g.remainder === exercise.answer.remainder;
    }
  }
}

/** One kind of Math practice of a Grade; its id is stable once shipped, since Daily Activity keys on it. */
export interface Topic {
  id: string;
  /** The Hebrew name teachers use. */
  name: string;
  emoji: string;
  kind: AnswerKind;
  /** A fresh Exercise; pure, all randomness from `random`. */
  generate(random: Random): Exercise;
}
