import type { Random } from "@/math/exercise";
import { seededRandom } from "@/lib/seededRandom";

/** `count` Exercises drawn from `generate` with a seeded source. */
export const draw = <E,>(generate: (random: Random) => E, count = 300, seed = 47): E[] => {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => generate(random));
};
