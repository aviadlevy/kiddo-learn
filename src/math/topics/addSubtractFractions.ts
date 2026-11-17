import { randomInt, type Topic } from "../exercise";
import { spokenFraction } from "../fraction";

/** Grade 4: adding and subtracting fractions with the same denominator, the result above 0 and up to 1. */
export const addSubtractFractions: Topic = {
  id: "add-subtract-fractions",
  name: "חיבור וחיסור שברים",
  emoji: "➕",
  kind: "fraction",
  generate(random) {
    const d = randomInt(random, 2, 10);
    // Over 2 the only difference is 1/2 − 1/2 = 0, so halves only add.
    const plus = d === 2 || random() < 0.5;
    // A sum up to d/d; a difference down to 1/d, since a − a = 0 would be about half the differences.
    const a = randomInt(random, plus ? 1 : 2, d - 1);
    const b = plus ? randomInt(random, 1, d - a) : randomInt(random, 1, a - 1);
    return {
      kind: "fraction",
      show: `${a}/${d} ${plus ? "+" : "−"} ${b}/${d} = ?`,
      spoken: `כמה זה ${spokenFraction(a, d)} ${plus ? "ועוד" : "פחות"} ${spokenFraction(b, d)}?`,
      answer: { numerator: plus ? a + b : a - b, denominator: d },
    };
  },
};
