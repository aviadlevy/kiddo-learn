import { formatNumber as f, randomInt, type Random, type Topic } from "../exercise";

/** `n` with one digit changed, keeping its digit count. */
function changeDigit(random: Random, n: number): number {
  const digits = String(n).split("").map(Number);
  const i = randomInt(random, 0, digits.length - 1);
  const digit = randomInt(random, i === 0 ? 1 : 0, 8);
  digits[i] = digit >= digits[i] ? digit + 1 : digit;
  return Number(digits.join(""));
}

/** `n` as the sum of its places: 450,007 → "400,000 + 50,000 + 7". */
const expanded = (n: number) =>
  String(n).split("").map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter((p) => p > 0);

/**
 * Grade 4: place value and comparing numbers to a million with `<` `=` `>`:
 * two numbers apart in one digit, or a number against an expanded form.
 */
export const bigNumbers: Topic = {
  id: "big-numbers",
  name: "מספרים עד מיליון",
  emoji: "🔢",
  kind: "comparison",
  generate(random) {
    const a = randomInt(random, 1_000, 999_999);
    // Equal pairs are rare at random; draw one about a fifth of the time.
    const b = random() < 0.2 ? a : changeDigit(random, a);
    let [left, right] = [f(a), f(b)];
    let [sayLeft, sayRight] = [String(a), String(b)];
    if (random() < 0.5) {
      const parts = expanded(a);
      [left, sayLeft] = [parts.map(f).join(" + "), parts.join(" ועוד ")];
    }
    const answer = a < b ? "<" : a > b ? ">" : "=";
    return { kind: "comparison", show: `${left} ◯ ${right}`, spoken: `איזה סימן בין ${sayLeft} ל-${sayRight}: גדול, קטן או שווה?`, answer };
  },
};
