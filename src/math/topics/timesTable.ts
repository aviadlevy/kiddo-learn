import { randomInt, type Topic } from "../exercise";

/** Grade 4 (review of Grade 3): the times table to 10×10 and its matching division. */
export const timesTable: Topic = {
  id: "times-table",
  name: "לוח הכפל",
  emoji: "✖️",
  kind: "number",
  generate(random) {
    const a = randomInt(random, 1, 10);
    const b = randomInt(random, 1, 10);
    if (random() < 0.5) return { kind: "number", show: `${a} × ${b} = ?`, spoken: `כמה זה ${a} כפול ${b}?`, answer: a * b };
    return { kind: "number", show: `${a * b} : ${a} = ?`, spoken: `כמה זה ${a * b} לחלק ל-${a}?`, answer: b };
  },
};
