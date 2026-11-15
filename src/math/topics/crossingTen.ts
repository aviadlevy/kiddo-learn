import { randomInt, type Topic } from "../exercise";

/** Grade 1: adding and subtracting within 20 crossing ten, מעבר עשרת (8 + 5, 14 − 6). */
export const crossingTen: Topic = {
  id: "crossing-ten",
  name: "מעבר עשרת",
  emoji: "🚀",
  kind: "number",
  generate(random) {
    if (random() < 0.5) {
      const a = randomInt(random, 2, 9);
      const b = randomInt(random, 11 - a, 9);
      return { kind: "number", show: `${a} + ${b} = ?`, spoken: `כמה זה ${a} ועוד ${b}?`, answer: a + b };
    }
    const units = randomInt(random, 1, 8);
    const a = 10 + units;
    const b = randomInt(random, units + 1, 9);
    return { kind: "number", show: `${a} − ${b} = ?`, spoken: `כמה זה ${a} פחות ${b}?`, answer: a - b };
  },
};
