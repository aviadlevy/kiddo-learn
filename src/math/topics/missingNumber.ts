import { pick, randomInt, type Topic } from "../exercise";

/** Grade 1: a missing number within 10 or 20, the = on either side (`? + 3 = 10`, `15 = 19 − ?`). */
export const missingNumber: Topic = {
  id: "missing-number",
  name: "המספר החסר",
  emoji: "❓",
  kind: "number",
  generate(random) {
    const max = pick(random, [10, 20]);
    const plus = random() < 0.5;
    // a op b = c, every number within 0..max.
    const a = randomInt(random, 0, max);
    const b = plus ? randomInt(random, 0, max - a) : randomInt(random, 0, a);
    const numbers = [a, b, plus ? a + b : a - b];
    const blank = randomInt(random, 0, 2);
    const [x, y, z] = numbers.map((n, i) => (i === blank ? "?" : String(n)));
    const [sx, sy, sz] = numbers.map((n, i) => (i === blank ? "משהו" : String(n)));
    const [op, word] = plus ? ["+", "ועוד"] : ["−", "פחות"];
    const show = random() < 0.5 ? `${x} ${op} ${y} = ${z}` : `${z} = ${x} ${op} ${y}`;
    return { kind: "number", show, spoken: `איזה מספר חסר? ${sx} ${word} ${sy} שווה ${sz}`, answer: numbers[blank] };
  },
};
