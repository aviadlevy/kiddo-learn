import { formatNumber as f, pick, randomInt, type Topic } from "../exercise";

/** Grade 4: × and ÷ by 10, 100 and 1000 (17 × 100, 1,700 : 100), and mentally with whole tens and hundreds (6 × 300, 1,800 : 6). */
export const tensHundreds: Topic = {
  id: "tens-hundreds",
  name: "כפל וחילוק בעשרות ובמאות",
  emoji: "💯",
  kind: "number",
  generate(random) {
    const times = random() < 0.5;
    let a: number, b: number;
    if (random() < 0.5) {
      // By 10, 100 or 1000: the whole number is n, up to 999,000.
      const n = randomInt(random, 1, 999);
      b = pick(random, [10, 100, 1000]);
      a = times ? n : n * b;
    } else {
      // A digit times a whole ten or hundred.
      const digit = randomInt(random, 2, 9);
      const round = randomInt(random, 2, 9) * pick(random, [10, 100]);
      [a, b] = times ? [digit, round] : [digit * round, digit];
    }
    const [op, word, answer] = times ? ["×", "כפול", a * b] : [":", "לחלק ל-", a / b];
    return { kind: "number", show: `${f(a)} ${op} ${f(b)} = ?`, spoken: `כמה זה ${a} ${word}${times ? " " : ""}${b}?`, answer };
  },
};
