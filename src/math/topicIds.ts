/**
 * Every Topic's id, in catalogue order: all the sync server needs of Math, without loading the generators.
 * A new Topic adds its id here too; a catalogue test keeps the two in step.
 */
export const TOPIC_IDS: readonly string[] = [
  // Grade 1
  "counting-20",
  "compare-20",
  "before-after-20",
  "add-subtract-10",
  "splits-10",
  "missing-number-10",
  "add-subtract-20",
  "missing-number-20",
  "whole-tens",
  "compare-100",
  "before-after-100",
  "crossing-ten",
  "sequences",
  "what-time",
  "set-clock",
  "match-clock",
  "word-problems-grade1",
  // Grade 4
  "times-table",
  "tens-hundreds",
  "add-subtract-1000",
  "multiply",
  "division-remainder",
  "order-of-operations",
  "place-value",
  "big-numbers",
  "rounding",
  "fraction-shaded",
  "fraction-of-quantity",
  "compare-fractions",
  "add-subtract-fractions",
  "word-problems-grade4",
];

/** The Clock Lesson's id in Daily Activity, where each visit counts as a round. */
export const CLOCK_LESSON_ID = "clock-lesson";

/** Everything whose rounds Math's Daily Activity counts: every Topic, and the Clock Lesson. */
export const MATH_ROUND_IDS: readonly string[] = [...TOPIC_IDS, CLOCK_LESSON_ID];
