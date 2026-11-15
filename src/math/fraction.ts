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

/** A fraction in spoken Hebrew, e.g. 3/4 "שלושה רבעים", 1/2 "חצי"; numerators 0-12, denominators 2-10. */
export function spokenFraction(numerator: number, denominator: number): string {
  const [one, many, feminine] = PARTS[denominator];
  if (numerator === 1) return one;
  return `${(feminine ? FEMININE : MASCULINE)[numerator]} ${many}`;
}
