import { pick, randomInt, type Random, type Topic } from "../exercise";

/** One expression: what it shows, how it's said, its value. */
type Shape = (random: Random) => [show: string, spoken: string, answer: number];

const OPEN = "פותחים סוגריים";
const CLOSE = "סוגרים סוגריים";
const small = (random: Random) => randomInt(random, 1, 10);

// × and : before + and −, brackets first; every division exact, nothing negative.
const SHAPES: readonly Shape[] = [
  (r) => { const [a, b, c] = [small(r), small(r), small(r)]; return [`${a} + ${b} × ${c}`, `${a} ועוד ${b} כפול ${c}`, a + b * c]; },
  (r) => { const [a, b, c] = [small(r), small(r), small(r)]; return [`(${a} + ${b}) × ${c}`, `${OPEN} ${a} ועוד ${b} ${CLOSE} כפול ${c}`, (a + b) * c]; },
  (r) => { const [a, b] = [small(r), small(r)]; const c = randomInt(r, 0, a * b); return [`${a} × ${b} − ${c}`, `${a} כפול ${b} פחות ${c}`, a * b - c]; },
  (r) => { const [a, b] = [small(r), small(r)]; const c = randomInt(r, 0, b); return [`${a} × (${b} − ${c})`, `${a} כפול ${OPEN} ${b} פחות ${c} ${CLOSE}`, a * (b - c)]; },
  (r) => { const [c, q] = [randomInt(r, 2, 9), small(r)]; const a = randomInt(r, q, 20); return [`${a} − ${c * q} : ${c}`, `${a} פחות ${c * q} לחלק ל-${c}`, a - q]; },
  (r) => { const [c, q] = [randomInt(r, 2, 9), small(r)]; const a = randomInt(r, 0, c * q); const b = c * q - a; return [`(${a} + ${b}) : ${c}`, `${OPEN} ${a} ועוד ${b} ${CLOSE} לחלק ל-${c}`, q]; },
];

/** Grade 4: order of operations with brackets, small operands, a whole non-negative answer. */
export const orderOfOperations: Topic = {
  id: "order-of-operations",
  name: "סדר פעולות החשבון",
  emoji: "🧩",
  kind: "number",
  generate(random) {
    const [show, spoken, answer] = pick(random, SHAPES)(random);
    return { kind: "number", show: `${show} = ?`, spoken: `כמה זה ${spoken}?`, answer };
  },
};
