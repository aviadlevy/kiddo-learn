import type { Time } from "./clock";

/** A random source like Math.random: a number in [0, 1). Generators take it so tests can seed it. */
export type Random = () => number;

/** A whole number from `min` to `max`, both included. */
export const randomInt = (random: Random, min: number, max: number) => min + Math.floor(random() * (max - min + 1));

/** A number as workbooks print it, with thousands separators: 1257324 → "1,257,324". */
export const formatNumber = (n: number) => n.toLocaleString("en-US");

/** One of `items`. */
export const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];

interface ExerciseBase {
  /** What the Child sees, written left to right as in the workbook, e.g. "3 + 4 = ?"; a fraction token "3/4" shows stacked. */
  show: string;
  /** A short Hebrew instruction shown above `show` when it alone can't say what to do, e.g. "עגלו למאות". */
  prompt?: string;
  /** The Hebrew sentence read aloud: digits stay digits, operators become words. */
  spoken: string;
  /** A clock face showing this time, shown with the Exercise. */
  clock?: Time;
}

/** An Exercise answered on the number pad. */
export interface NumberExercise extends ExerciseBase {
  kind: "number";
  answer: number;
}

/** An Exercise answered by tapping one of a few choices (e.g. clock times "3:05"). */
export interface ChoiceExercise extends ExerciseBase {
  kind: "choice";
  choices: string[];
  answer: string;
  /** The choices are times ("3:05"), each shown as a clock face. */
  clockChoices?: boolean;
}

/** An Exercise answered by setting both hands of a clock. */
export interface ClockExercise extends ExerciseBase {
  kind: "clock";
  answer: Time;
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

/** A fraction as school writes it, numerator over denominator. */
export interface Fraction {
  numerator: number;
  denominator: number;
}

/** An Exercise answered with a stacked fraction; any equal fraction is right. `shaded` draws a shape split into `denominator` parts with `numerator` shaded. */
export interface FractionExercise extends ExerciseBase {
  kind: "fraction";
  answer: Fraction;
  shaded?: Fraction;
}

/**
 * One Math question, by answer kind. A new kind
 * adds its interface to this union, a case to `isCorrect`, and an input to AnswerInput.
 */
export type Exercise = NumberExercise | ComparisonExercise | ChoiceExercise | ClockExercise | QuotientRemainderExercise | FractionExercise;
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
    case "clock": {
      const g = given as Given<"clock">;
      return g.hour === exercise.answer.hour && g.minute === exercise.answer.minute;
    }
    case "quotient-remainder": {
      const g = given as Given<"quotient-remainder">;
      return g.quotient === exercise.answer.quotient && g.remainder === exercise.answer.remainder;
    }
    case "fraction": {
      // Equal fractions (2/4 for 1/2) are right: reducing is taught only in Grade 5.
      const { numerator, denominator } = given as Fraction;
      return denominator > 0 && numerator * exercise.answer.denominator === exercise.answer.numerator * denominator;
    }
  }
}

/** What tells two Exercises apart: every field but the order of the choices. */
const exerciseKey = (e: Exercise) => JSON.stringify(e, (field, value) => (field === "choices" ? undefined : value));
/** Draws per round slot before a Topic with too few distinct Exercises may repeat one. */
const TRIES_PER_EXERCISE = 20;

/** `length` Exercises of `topic` with no repeats, unless the Topic has too few distinct ones to fill the round. */
export function drawRound(topic: Topic, random: Random, length: number): Exercise[] {
  const round: Exercise[] = [];
  const seen = new Set<string>();
  for (let tries = 0; round.length < length; tries++) {
    const exercise = topic.generate(random);
    const key = exerciseKey(exercise);
    if (seen.has(key) && tries < length * TRIES_PER_EXERCISE) continue;
    seen.add(key);
    round.push(exercise);
  }
  return round;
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
