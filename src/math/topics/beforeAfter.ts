import { randomInt, type Topic } from "../exercise";

/** Grade 1: the number before, after or between numbers from 0 to `max`. */
const beforeAfterWithin = (max: number): Topic => ({
  id: `before-after-${max}`,
  name: `לפני, אחרי ובין עד ${max}`,
  emoji: "↔️",
  kind: "number",
  generate(random) {
    const shape = randomInt(random, 0, 2);
    if (shape === 0) {
      const n = randomInt(random, 0, max - 1);
      return { kind: "number", show: `${n}, ?`, spoken: `איזה מספר בא אחרי ${n}?`, answer: n + 1 };
    }
    if (shape === 1) {
      const n = randomInt(random, 1, max);
      return { kind: "number", show: `?, ${n}`, spoken: `איזה מספר בא לפני ${n}?`, answer: n - 1 };
    }
    const n = randomInt(random, 0, max - 2);
    return { kind: "number", show: `${n}, ?, ${n + 2}`, spoken: `איזה מספר בא בין ${n} ל-${n + 2}?`, answer: n + 1 };
  },
});

/** Early in the year, with the numbers to 20. */
export const beforeAfter20 = beforeAfterWithin(20);
/** Once the numbers to 100 are learned, next to comparing them. */
export const beforeAfter100 = beforeAfterWithin(100);
