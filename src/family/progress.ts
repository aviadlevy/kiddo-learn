/** How answers change the Child's progress: pure rules the Family store applies on a Child or Guest Device. */
import type { Progress } from "./transport";
import { TRICKY_CLEARED, isTrickyStreak, mergedStreak, wordKey } from "./rules";

/** Whether a Word is Tricky in `progress`: it has a Mistake and hasn't since been answered correctly twice in a row. */
export const isTricky = (progress: Progress, english: string) => isTrickyStreak(progress[wordKey(english)]);

/**
 * The progress after an answer about one Word: a Mistake starts its count at 0, a correct answer adds one.
 * Null when nothing changes: a correct answer only counts toward clearing a Word that is still Tricky.
 */
export function answered(progress: Progress, english: string, correct: boolean): Progress | null {
  const key = wordKey(english);
  const streak = progress[key];
  if (correct && (streak === undefined || streak >= TRICKY_CLEARED)) return null;
  return { ...progress, [key]: correct ? (streak ?? 0) + 1 : 0 };
}

/** The progress after a Word is renamed from `from` to `to`; on a merge the lower count wins. Null when `from` has none. */
export function renamed(progress: Progress, from: string, to: string): Progress | null {
  const [fromKey, toKey] = [wordKey(from), wordKey(to)];
  const moved = progress[fromKey];
  if (fromKey === toKey || moved === undefined) return null;
  const { [fromKey]: _, ...rest } = progress;
  return { ...rest, [toKey]: mergedStreak(moved, progress[toKey]) };
}
