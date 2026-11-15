import { randomInt, type Topic } from "../exercise";
import { spokenFraction } from "../fraction";

/** Grade 4: adding and subtracting fractions with the same denominator, the result from 0 to 1. */
export const addSubtractFractions: Topic = {
  id: "add-subtract-fractions",
  name: "חיבור וחיסור שברים",
  emoji: "➕",
  kind: "fraction",
  generate(random) {
    const d = randomInt(random, 2, 10);
    const plus = random() < 0.5;
    const a = randomInt(random, 1, d - 1);
    // A sum up to d/d; a difference down to 0.
    const b = plus ? randomInt(random, 1, d - a) : randomInt(random, 1, a);
    return {
      kind: "fraction",
      show: `${a}/${d} ${plus ? "+" : "−"} ${b}/${d} = ?`,
      spoken: `כמה זה ${spokenFraction(a, d)} ${plus ? "ועוד" : "פחות"} ${spokenFraction(b, d)}?`,
      answer: { numerator: plus ? a + b : a - b, denominator: d },
    };
  },
};
