import { pick, randomInt, type Random, type Topic } from "../exercise";
import { spokenFraction } from "../fraction";

/** [numerator, denominator]; a denominator of 1 is the whole number 1. */
type Side = [number, number];

/** The pairs Grade 4 compares without a common denominator. */
const PAIRS: ((random: Random) => [Side, Side])[] = [
  // Same denominator.
  (random) => {
    const d = randomInt(random, 2, 10);
    return [[randomInt(random, 1, d), d], [randomInt(random, 1, d), d]];
  },
  // Same numerator, two different denominators.
  (random) => {
    const a = randomInt(random, 2, 10);
    const other = randomInt(random, 2, 9);
    const b = other >= a ? other + 1 : other;
    const n = randomInt(random, 1, Math.min(a, b) - 1);
    return [[n, a], [n, b]];
  },
  // Against ½.
  (random) => {
    const d = randomInt(random, 3, 10);
    return [[randomInt(random, 1, d - 1), d], [1, 2]];
  },
  // Against 1, from below it to just above it.
  (random) => {
    const d = randomInt(random, 2, 10);
    return [[randomInt(random, 1, d + 1), d], [1, 1]];
  },
];

const shown = ([n, d]: Side) => (d === 1 ? `${n}` : `${n}/${d}`);
const said = ([n, d]: Side) => (d === 1 ? `${n}` : spokenFraction(n, d));

/** Grade 4: comparing fractions with the same denominator, the same numerator, or against ½ and 1. */
export const compareFractions: Topic = {
  id: "compare-fractions",
  name: "השוואת שברים",
  emoji: "⚖️",
  kind: "comparison",
  generate(random) {
    const [left, right] = pick(random, PAIRS)(random);
    const [l, r] = [left[0] * right[1], right[0] * left[1]];
    return {
      kind: "comparison",
      show: `${shown(left)} ◯ ${shown(right)}`,
      spoken: `איזה סימן בין ${said(left)} לבין ${said(right)}: גדול, קטן או שווה?`,
      answer: l < r ? "<" : l > r ? ">" : "=",
    };
  },
};
