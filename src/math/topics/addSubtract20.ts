import { randomInt, type Topic } from "../exercise";

/** Grade 1: adding and subtracting in the second ten without crossing ten (13 + 4, 17 − 5). */
export const addSubtract20: Topic = {
  id: "add-subtract-20",
  name: "חיבור וחיסור עד 20 בלי מעבר עשרת",
  emoji: "🧮",
  kind: "number",
  generate(random) {
    if (random() < 0.5) {
      const units = randomInt(random, 0, 8);
      const a = 10 + units;
      const b = randomInt(random, 1, 9 - units);
      return { kind: "number", show: `${a} + ${b} = ?`, spoken: `כמה זה ${a} ועוד ${b}?`, answer: a + b };
    }
    const units = randomInt(random, 1, 9);
    const a = 10 + units;
    const b = randomInt(random, 1, units);
    return { kind: "number", show: `${a} − ${b} = ?`, spoken: `כמה זה ${a} פחות ${b}?`, answer: a - b };
  },
};
