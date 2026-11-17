import { pick, randomInt, type Random, type Topic } from "../exercise";
import { isReduced, reducedNumerators, spokenFraction } from "../fraction";

/** [numerator, denominator]; a denominator of 1 is the whole number 1. */
type Side = [number, number];

/** A reduced numerator over d, from 1 to max (d/d included). */
const pickNumerator = (random: Random, d: number, max: number) => pick(random, reducedNumerators(d, max));

/** The pairs Grade 4 compares without a common denominator, each fraction reduced. */
const PAIRS: ((random: Random) => [Side, Side])[] = [
  // Same denominator.
  (random) => {
    const d = randomInt(random, 2, 10);
    return [[pickNumerator(random, d, d), d], [pickNumerator(random, d, d), d]];
  },
  // Same numerator, two different denominators.
  (random) => {
    const a = randomInt(random, 2, 10);
    const other = randomInt(random, 2, 9);
    const b = other >= a ? other + 1 : other;
    const n = pick(random, reducedNumerators(a, Math.min(a, b) - 1).filter((m) => isReduced(m, b)));
    return [[n, a], [n, b]];
  },
  // Against ½.
  (random) => {
    const d = randomInt(random, 3, 10);
    return [[pickNumerator(random, d, d - 1), d], [1, 2]];
  },
  // Against 1, from below it to just above it.
  (random) => {
    const d = randomInt(random, 2, 10);
    return [[pickNumerator(random, d, d + 1), d], [1, 1]];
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
