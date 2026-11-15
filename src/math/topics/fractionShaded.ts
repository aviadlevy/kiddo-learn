import { pick, randomInt, type Topic } from "../exercise";

/** Grade 4: what part of a shape split into equal parts is shaded? */
export const fractionShaded: Topic = {
  id: "fraction-shaded",
  name: "איזה חלק צבוע?",
  emoji: "🟦",
  kind: "fraction",
  generate(random) {
    const denominator = pick(random, [2, 3, 4, 5, 6, 8, 10]);
    const numerator = randomInt(random, 1, denominator - 1);
    const part = { numerator, denominator };
    return { kind: "fraction", show: "", spoken: "איזה חלק מהצורה צבוע?", answer: part, shaded: part };
  },
};
