import { randomInt, type Topic } from "../exercise";

/** Grade 1: adding and subtracting whole tens within 100 (30 + 40, 90 − 60). */
export const wholeTens: Topic = {
  id: "whole-tens",
  name: "עשרות שלמות עד 100",
  emoji: "💯",
  kind: "number",
  generate(random) {
    if (random() < 0.5) {
      const a = randomInt(random, 1, 9) * 10;
      const b = randomInt(random, 1, 10 - a / 10) * 10;
      return { kind: "number", show: `${a} + ${b} = ?`, spoken: `כמה זה ${a} ועוד ${b}?`, answer: a + b };
    }
    // b < a: "a − a = 0" would be about a third of the subtractions.
    const a = randomInt(random, 2, 10) * 10;
    const b = randomInt(random, 1, a / 10 - 1) * 10;
    return { kind: "number", show: `${a} − ${b} = ?`, spoken: `כמה זה ${a} פחות ${b}?`, answer: a - b };
  },
};
