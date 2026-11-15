import { randomInt, type Topic } from "../exercise";

/** Grade 4: a multi-digit number times a 1-digit or 2-digit number, product ≤ 1,000. */
export const multiply: Topic = {
  id: "multiply",
  name: "כפל בחד-ספרתי ובדו-ספרתי",
  emoji: "🧮",
  kind: "number",
  generate(random) {
    const b = random() < 0.5 ? randomInt(random, 2, 9) : randomInt(random, 11, 50);
    const a = randomInt(random, 10, Math.floor(1000 / b));
    return { kind: "number", show: `${a} × ${b} = ?`, spoken: `כמה זה ${a} כפול ${b}?`, answer: a * b };
  },
};
