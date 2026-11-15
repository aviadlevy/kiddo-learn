import { randomInt, type Topic } from "../exercise";

/** Grade 1: splits of 10 (פירוקים של 10), `? + b = 10`. */
export const splits10: Topic = {
  id: "splits-10",
  name: "פירוקים של 10",
  emoji: "🔟",
  kind: "number",
  generate(random) {
    const b = randomInt(random, 0, 10);
    return { kind: "number", show: `? + ${b} = 10`, spoken: `כמה צריך להוסיף ל-${b} כדי לקבל 10?`, answer: 10 - b };
  },
};
