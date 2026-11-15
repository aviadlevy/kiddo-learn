import { formatNumber as f, randomInt, type Topic } from "../exercise";

/** Grade 4: multi-digit adding and subtracting, operands and answers within 1,000. */
export const addSubtract1000: Topic = {
  id: "add-subtract-1000",
  name: "חיבור וחיסור עד 1,000",
  emoji: "➕",
  kind: "number",
  generate(random) {
    // a ± b = c with the bigger of a and c at least 100, so a column method pays off.
    const big = randomInt(random, 100, 1000);
    const small = randomInt(random, 10, big);
    if (random() < 0.5) {
      const b = big - small;
      return { kind: "number", show: `${f(small)} + ${f(b)} = ?`, spoken: `כמה זה ${small} ועוד ${b}?`, answer: big };
    }
    return { kind: "number", show: `${f(big)} − ${f(small)} = ?`, spoken: `כמה זה ${big} פחות ${small}?`, answer: big - small };
  },
};
