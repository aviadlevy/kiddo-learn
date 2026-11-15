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
    const a = randomInt(random, 1, 10);
    const b = randomInt(random, 1, a);
    return { kind: "number", show: `${a} − ${b} = ?`, spoken: `כמה זה ${a} פחות ${b}?`, answer: a - b };
  },
};
