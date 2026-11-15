import type { Random } from "@/math/exercise";

/** A repeatable random source (mulberry32) for generator tests: the same seed draws the same Exercises. */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` Exercises drawn from `generate` with a seeded source. */
export const draw = <E,>(generate: (random: Random) => E, count = 300, seed = 47): E[] => {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => generate(random));
};
