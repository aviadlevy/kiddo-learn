import { pick, randomInt, type Topic } from "../exercise";
import { reducedNumerators, spokenFraction } from "../fraction";

/** Grade 4: n/d of a quantity that d divides, up to 60, so the answer is whole. */
export const fractionOfQuantity: Topic = {
  id: "fraction-of-quantity",
  name: "שבר מכמות",
  emoji: "🍕",
  kind: "number",
  generate(random) {
    const denominator = randomInt(random, 2, 10);
    const numerator = pick(random, reducedNumerators(denominator, denominator - 1));
    const quantity = denominator * randomInt(random, 1, Math.floor(60 / denominator));
    return {
      kind: "number",
      // The LRM keeps "מ-12" in order inside the LTR Exercise; without it the bidi algorithm shows "12-מ".
      show: `${numerator}/${denominator} מ‎-${quantity} = ?`,
      spoken: `כמה זה ${spokenFraction(numerator, denominator)} מ-${quantity}?`,
      answer: (quantity / denominator) * numerator,
    };
  },
};
