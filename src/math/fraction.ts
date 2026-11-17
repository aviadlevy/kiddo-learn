/** Hebrew counting words 0-12 before a masculine and a feminine noun ("שני שלישים", "שתי חמישיות"). */
const MASCULINE = ["אפס", "אחד", "שני", "שלושה", "ארבעה", "חמישה", "שישה", "שבעה", "שמונה", "תשעה", "עשרה", "אחד עשר", "שנים עשר"];
const FEMININE = ["אפס", "אחת", "שתי", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע", "עשר", "אחת עשרה", "שתים עשרה"];

/** The part names for denominators 2-10: singular, plural, and whether the noun is feminine. */
const PARTS: Record<number, [string, string, boolean]> = {
  2: ["חצי", "חצאים", false],
  3: ["שליש", "שלישים", false],
  4: ["רבע", "רבעים", false],
  5: ["חמישית", "חמישיות", true],
  6: ["שישית", "שישיות", true],
  7: ["שביעית", "שביעיות", true],
  8: ["שמינית", "שמיניות", true],
  9: ["תשיעית", "תשיעיות", true],
  10: ["עשירית", "עשיריות", true],
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Whether n/d is shown reduced; d/d counts, as the whole 1. */
export const isReduced = (n: number, d: number) => n === d || gcd(n, d) === 1;

/** The numerators 1..max that give a reduced fraction over `denominator`. */
export const reducedNumerators = (denominator: number, max: number) =>
  Array.from({ length: max }, (_, i) => i + 1).filter((n) => isReduced(n, denominator));

/** A fraction in spoken Hebrew, e.g. 3/4 "שלושה רבעים", 1/2 "חצי"; numerators 0-12, denominators 2-10. */
export function spokenFraction(numerator: number, denominator: number): string {
  const [one, many, feminine] = PARTS[denominator];
  if (numerator === 1) return one;
  return `${(feminine ? FEMININE : MASCULINE)[numerator]} ${many}`;
}
