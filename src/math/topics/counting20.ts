import { pick, randomInt, type Topic } from "../exercise";

/** Single-code-point emoji, so each one is one object to count, with its Hebrew plural. */
const OBJECTS = [
  ["🍎", "תפוחים"], ["🐟", "דגים"], ["🎈", "בלונים"], ["🍓", "תותים"], ["🌸", "פרחים"], ["🚗", "מכוניות"], ["🐶", "כלבים"], ["🍌", "בננות"],
] as const;
const GROUP = 5;
/** Word joiner: no line break inside a group of five, only between groups. */
const JOIN = "\u2060";

/** Grade 1: counting 1-20 objects (מנייה), shown in groups of five. */
export const counting20: Topic = {
  id: "counting-20",
  name: "מנייה עד 20",
  emoji: "🔢",
  kind: "number",
  generate(random) {
    const [emoji, word] = pick(random, OBJECTS);
    const count = randomInt(random, 1, 20);
    const groups = Array.from({ length: Math.ceil(count / GROUP) }, (_, i) => Array(Math.min(GROUP, count - i * GROUP)).fill(emoji).join(JOIN));
    return { kind: "number", show: groups.join(" "), spoken: `כמה ${word} יש?`, answer: count };
  },
};
