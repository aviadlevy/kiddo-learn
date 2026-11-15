import { randomInt, type Topic } from "../exercise";

/** Grade 1: the number before, after or between numbers up to 100. */
export const beforeAfter: Topic = {
  id: "before-after",
  name: "לפני, אחרי ובין",
  emoji: "↔️",
  kind: "number",
  generate(random) {
    const shape = randomInt(random, 0, 2);
    if (shape === 0) {
      const n = randomInt(random, 0, 99);
      return { kind: "number", show: `${n}, ?`, spoken: `איזה מספר בא אחרי ${n}?`, answer: n + 1 };
    }
    if (shape === 1) {
      const n = randomInt(random, 1, 100);
      return { kind: "number", show: `?, ${n}`, spoken: `איזה מספר בא לפני ${n}?`, answer: n - 1 };
    }
    const n = randomInt(random, 0, 98);
    return { kind: "number", show: `${n}, ?, ${n + 2}`, spoken: `איזה מספר בא בין ${n} ל-${n + 2}?`, answer: n + 1 };
  },
};
