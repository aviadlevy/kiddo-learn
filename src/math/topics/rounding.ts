import { formatNumber as f, pick, randomInt, type Topic } from "../exercise";

const PLACES = [
  { place: 10, prompt: "עגלו לעשרות", max: 9_999 },
  { place: 100, prompt: "עגלו למאות", max: 99_999 },
  { place: 1000, prompt: "עגלו לאלפים", max: 999_999 },
] as const;

/** Grade 4: rounding to the nearest 10, 100 or 1000; halfway rounds up. */
export const rounding: Topic = {
  id: "rounding",
  name: "עיגול מספרים",
  emoji: "🎯",
  kind: "number",
  generate(random) {
    const { place, prompt, max } = pick(random, PLACES);
    let n = randomInt(random, place, max);
    // Halfway is the case to learn; draw it about a fifth of the time.
    if (random() < 0.2) n = n - (n % place) + place / 2;
    const answer = Math.round(n / place) * place;
    return { kind: "number", prompt, show: `${f(n)} ≈ ?`, spoken: `${prompt} את ${n}`, answer };
  },
};
