import { pick, randomInt, type Topic } from "../exercise";

const LENGTH = 5;

/** Grade 1: number sequences going up in steps of 1, 2, 5 or 10, with one blank. */
export const sequences: Topic = {
  id: "sequences",
  name: "סדרות",
  emoji: "🪜",
  kind: "number",
  generate(random) {
    const step = pick(random, [1, 2, 5, 10]);
    // Steps of 5 and 10 start on a multiple of the step, as the class skip-counts.
    const unit = step >= 5 ? step : 1;
    const start = randomInt(random, 0, (100 - step * (LENGTH - 1)) / unit) * unit;
    const terms = Array.from({ length: LENGTH }, (_, i) => start + i * step);
    const blank = randomInt(random, 0, LENGTH - 1);
    const show = terms.map((t, i) => (i === blank ? "?" : String(t))).join(", ");
    const spoken = `מה המספר החסר בסדרה? ${terms.map((t, i) => (i === blank ? "משהו" : String(t))).join(", ")}`;
    return { kind: "number", show, spoken, answer: terms[blank] };
  },
};
