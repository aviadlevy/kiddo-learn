/** How answers change the Child's progress: pure rules the Family store applies on a Child or Guest Device. */
import type { DayTally, FamilyState, Game, Level, Membership, Progress, ProgressWrite } from "./transport";
import { stickersFor } from "@/stickers/stickers";
import { MAX_DAY_MISTAKES, TRICKY_CLEARED, addTally, emptyMath, isTrickyStreak, mergedStreak, wordKey } from "./rules";
import { childById } from "./children";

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

/**
 * What a Play Device keeps after reading its Family. The server's progress wins, since a Parent's rename relabels progress there;
 * but where a write of the device's own may be missing from the read (still queued, or accepted while the read was under way),
 * the device's own value stands: it is the one progress writer (ADR 0001).
 */
export function afterRead(read: FamilyState, own: FamilyState, unconfirmed: ProgressWrite[]): FamilyState {
  return {
    ...read,
    children: read.children.map((c) => {
      const mine = childById(own.children, c.child.id);
      if (!mine) return c;
      const progress = { ...c.progress };
      const mockTests = { ...c.mockTests };
      for (const write of unconfirmed.filter((w) => w.childId === c.child.id)) {
        if (write.kind === "word" && mine.progress[write.word] !== undefined) progress[write.word] = mine.progress[write.word];
        if (write.kind === "mockTest" && mine.mockTests[write.listId]) mockTests[write.listId] = mine.mockTests[write.listId];
      }
      return { ...c, progress, mockTests };
    }),
  };
}

/** Today's tally so far: `tally` if it is for `date`, else a fresh day. */
const dayOf = (tally: DayTally | undefined, date: string): DayTally => (tally?.date === date ? tally : { date, levels: {}, rounds: {}, mistakes: {} });

const oneAnswer = (correct: boolean) => ({ answers: 1, correct: correct ? 1 : 0 });

/** The day's tally after one answer about `english` at `level`; a wrong one is a Mistake on that Word. */
export function tallyAnswer(tally: DayTally | undefined, date: string, level: Level, english: string, correct: boolean): DayTally {
  const day = dayOf(tally, date);
  const counted = { ...day, levels: { ...day.levels, [level]: addTally(day.levels[level], oneAnswer(correct)) } };
  const key = wordKey(english);
  const room = key in day.mistakes || Object.keys(day.mistakes).length < MAX_DAY_MISTAKES;
  return correct || !room ? counted : { ...counted, mistakes: { ...day.mistakes, [key]: (day.mistakes[key] ?? 0) + 1 } };
}

/** The day's tally after a finished round of `game`. */
export function tallyRound(tally: DayTally | undefined, date: string, game: Game): DayTally {
  const day = dayOf(tally, date);
  return { ...day, rounds: { ...day.rounds, [game]: (day.rounds[game] ?? 0) + 1 } };
}

/** The day's tally after one Math answer on the Topic `topicId`. */
export function tallyMathAnswer(tally: DayTally | undefined, date: string, topicId: string, correct: boolean): DayTally {
  const day = dayOf(tally, date);
  const math = day.math ?? emptyMath();
  return { ...day, math: { ...math, topics: { ...math.topics, [topicId]: addTally(math.topics[topicId], oneAnswer(correct)) } } };
}

/** The day's tally after a finished Math round of `id`: a Topic, or the Clock Lesson. */
export function tallyMathRound(tally: DayTally | undefined, date: string, id: string): DayTally {
  const day = dayOf(tally, date);
  const math = day.math ?? emptyMath();
  return { ...day, math: { ...math, rounds: { ...math.rounds, [id]: (math.rounds[id] ?? 0) + 1 } } };
}

/** The progress queue with `write` added: a day's tally replaces one still queued for that Child and date, in its place, so the queue holds one per Child and date. */
export function queued(queue: ProgressWrite[], write: ProgressWrite): ProgressWrite[] {
  const at = write.kind === "activity" ? queue.findIndex((w) => w.kind === "activity" && w.date === write.date && w.childId === write.childId) : -1;
  return at < 0 ? [...queue, write] : queue.map((w, i) => (i === at ? write : w));
}

/** The Child's Sticker Points over every device: the other devices' totals as last read, and this device's own. Stored under the old "correct" names. */
export function pointsTotal({ state, deviceId, ownCorrectTotals }: Membership, childId: string): number {
  const others = Object.entries(childById(state.children, childId)?.correctTotals ?? {}).filter(([id]) => id !== deviceId);
  return others.reduce((sum, [, total]) => sum + total, ownCorrectTotals?.[childId] ?? 0);
}

/**
 * The device's own totals after a Family read: never below what the server holds for this device, so a device whose own copy was lost
 * (e.g. saved over by an app build from before Stickers) gets it back instead of earning from 0 under a server total that never lowers.
 */
export function ownTotalsAfterRead({ state, deviceId, ownCorrectTotals = {} }: Membership): Record<string, number> {
  const synced = state.children.flatMap(({ child, correctTotals }) => (deviceId && correctTotals?.[deviceId] ? [[child.id, correctTotals[deviceId]] as const] : []));
  return { ...ownCorrectTotals, ...Object.fromEntries(synced.map(([id, total]) => [id, Math.max(total, ownCorrectTotals[id] ?? 0)])) };
}

/** The membership after the Child `childId` earns `points` Sticker Points on this device, with each new Sticker it earns queued to show. */
export function earnedPoints(membership: Membership, childId: string, points: number): Membership {
  if (points <= 0) return membership;
  const { ownCorrectTotals = {}, unseenStickers = {} } = membership;
  const before = stickersFor(pointsTotal(membership, childId));
  const next = { ...membership, ownCorrectTotals: { ...ownCorrectTotals, [childId]: (ownCorrectTotals[childId] ?? 0) + points } };
  const after = stickersFor(pointsTotal(next, childId));
  if (after === before) return next;
  const earned = Array.from({ length: after - before }, (_, i) => before + i);
  return { ...next, unseenStickers: { ...unseenStickers, [childId]: [...(unseenStickers[childId] ?? []), ...earned] } };
}
