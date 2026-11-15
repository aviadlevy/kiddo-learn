import { formatNumber as f, pick, randomInt, type Topic } from "../exercise";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Grade 4: the value of one digit in a number up to 999,999, e.g. the 5 in 352,817 is worth 50,000. */
export const placeValue: Topic = {
  id: "place-value",
  name: "ערך המקום",
  emoji: "📍",
  kind: "number",
  generate(random) {
    const length = randomInt(random, 4, 6);
    const at = randomInt(random, 0, length - 1);
    const digit = randomInt(random, 1, 9);
    // The asked digit shows only once, so the question has one answer.
    const others = DIGITS.filter((d) => d !== digit);
    const digits = Array.from({ length }, (_, i) => (i === at ? digit : pick(random, i === 0 ? others.filter((d) => d > 0) : others)));
    const n = Number(digits.join(""));
    return {
      kind: "number",
      prompt: `מה ערך הספרה ${digit}?`,
      show: f(n),
      spoken: `מה ערך הספרה ${digit} במספר ${n}?`,
      answer: digit * 10 ** (length - 1 - at),
    };
  },
};
