import { randomInt, type Topic } from "../exercise";

/** Grade 1: comparing two numbers, half within 0-20 and half within 0-100. */
export const compare100: Topic = {
  id: "compare-100",
  name: "השוואת מספרים",
  emoji: "⚖️",
  kind: "comparison",
  generate(random) {
    const max = random() < 0.5 ? 20 : 100;
    const a = randomInt(random, 0, max);
    // Equal pairs are rare at random; draw one about a fifth of the time.
    const b = random() < 0.2 ? a : randomInt(random, 0, max);
    const answer = a < b ? "<" : a > b ? ">" : "=";
    return { kind: "comparison", show: `${a} ◯ ${b}`, spoken: `איזה סימן בין ${a} ל-${b}: גדול, קטן או שווה?`, answer };
  },
};
