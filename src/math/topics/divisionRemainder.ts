import { randomInt, type Topic } from "../exercise";

/** Grade 4: division with remainder, dividend ≤ 100 and divisor 2-9, answered as quotient and remainder. */
export const divisionRemainder: Topic = {
  id: "division-remainder",
  name: "חילוק עם שארית",
  emoji: "➗",
  kind: "quotient-remainder",
  generate(random) {
    const divisor = randomInt(random, 2, 9);
    const dividend = randomInt(random, divisor, 100);
    return {
      kind: "quotient-remainder",
      show: `${dividend} : ${divisor} = ?`,
      spoken: `כמה זה ${dividend} לחלק ל-${divisor}? מה המנה ומה השארית?`,
      answer: { quotient: Math.floor(dividend / divisor), remainder: dividend % divisor },
    };
  },
};
