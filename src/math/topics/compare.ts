import { randomInt, type Topic } from "../exercise";

/** Grade 1: comparing two numbers from 0 to `max`. */
const compareWithin = (max: number): Topic => ({
  id: `compare-${max}`,
  name: `השוואת מספרים עד ${max}`,
  emoji: "⚖️",
  kind: "comparison",
  generate(random) {
    const a = randomInt(random, 0, max);
    // Equal pairs are rare at random; draw one about a fifth of the time.
    const b = random() < 0.2 ? a : randomInt(random, 0, max);
    const answer = a < b ? "<" : a > b ? ">" : "=";
    return { kind: "comparison", show: `${a} ◯ ${b}`, spoken: `איזה סימן בין ${a} ל-${b}: גדול, קטן או שווה?`, answer };
  },
});

/** Early in the year, with the numbers to 20. */
export const compare20 = compareWithin(20);
/** Once the numbers to 100 and whole tens are learned. */
export const compare100 = compareWithin(100);
