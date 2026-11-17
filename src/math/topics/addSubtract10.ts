import { randomInt, type Topic } from "../exercise";

/** Grade 1: adding and subtracting within 10 (3 + 4, 9 − 5). */
export const addSubtract10: Topic = {
  id: "add-subtract-10",
  name: "חיבור וחיסור עד 10",
  emoji: "➕",
  kind: "number",
  generate(random) {
    if (random() < 0.5) {
      const a = randomInt(random, 0, 9);
      const b = randomInt(random, 1, 10 - a);
      return { kind: "number", show: `${a} + ${b} = ?`, spoken: `כמה זה ${a} ועוד ${b}?`, answer: a + b };
    }
    // b < a: "a − a = 0" would be about a third of the subtractions.
    const a = randomInt(random, 2, 10);
    const b = randomInt(random, 1, a - 1);
    return { kind: "number", show: `${a} − ${b} = ?`, spoken: `כמה זה ${a} פחות ${b}?`, answer: a - b };
  },
};
