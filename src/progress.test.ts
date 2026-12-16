import { describe, it, expect } from "vitest";
import { afterRead } from "./family/progress";
import { playedOn, topicSummaries } from "./family/stats";
import type { ChildState, DailyActivity, FamilyState, LevelTally } from "./family/transport";

const child = (id: string, progress: ChildState["progress"], mockTests: ChildState["mockTests"] = {}): ChildState => ({
  child: { id, nickname: id, emoji: "🧒", activeListId: null, listLocked: false }, progress, mockTests,
});
const state = (...children: ChildState[]): FamilyState => ({ role: "child", children, lists: [], wordBank: { added: {}, edits: {} } });
const result = (score: number) => ({ score, total: 3, date: "2026-11-01T00:00:00Z", wrong: [] });

describe("a Play Device reading its Family", () => {
  it("takes the server's progress, except for its own writes the read may not include yet", () => {
    const read = state(child("jane", { cat: 0, dog: 2 }, { l1: result(1) }));
    const own = state(child("jane", { cat: 2, dog: 0, sun: 1 }, { l1: result(3) }));
    const kept = afterRead(read, own, [{ childId: "jane", kind: "word", word: "dog", correctStreak: 0 }, { childId: "jane", kind: "word", word: "sun", correctStreak: 1 }]).children[0];
    expect(kept.progress).toEqual({ cat: 0, dog: 0, sun: 1 });
    expect(kept.mockTests).toEqual({ l1: result(1) });

    expect(afterRead(read, own, [{ childId: "jane", kind: "mockTest", listId: "l1", score: 3, total: 3, wrong: [] }]).children[0].mockTests).toEqual({ l1: result(3) });
  });

  it("keeps a write's value only on the Child it was given for", () => {
    const read = state(child("jane", { dog: 2 }), child("john", { dog: 2 }));
    const own = state(child("jane", { dog: 0 }), child("john", { dog: 0 }));
    const [jane, john] = afterRead(read, own, [{ childId: "john", kind: "word", word: "dog", correctStreak: 0 }]).children;
    expect(jane.progress).toEqual({ dog: 2 });
    expect(john.progress).toEqual({ dog: 0 });
  });
});

describe("Math Topics on the Progress page", () => {
  const day = (topics: Record<string, [number, number]>, rounds: Record<string, number>) => ({
    levels: {}, rounds: {}, mistakes: {},
    math: { topics: Object.fromEntries(Object.entries(topics).map(([id, [answers, correct]]) => [id, { answers, correct }])), rounds },
  });

  it("adds up each Topic over the days, weakest first, leaving out the Clock Lesson and days outside the window", () => {
    const activity = {
      "2026-11-01": day({ a: [10, 10] }, { a: 1 }),
      "2026-11-07": day({ a: [10, 5], b: [10, 9] }, { a: 1, b: 1, "clock-lesson": 3 }),
      "2026-11-08": day({ c: [4, 1] }, { c: 1 }),
    };
    expect(topicSummaries(activity, ["2026-11-07", "2026-11-08"])).toEqual([
      ["c", { answers: 4, correct: 1, rounds: 1 }],
      ["a", { answers: 10, correct: 5, rounds: 1 }],
      ["b", { answers: 10, correct: 9, rounds: 1 }],
    ]);
  });
});

describe("A day played", () => {
  const mathDay = (topics: Record<string, LevelTally>, rounds: Record<string, number>): DailyActivity =>
    ({ levels: {}, rounds: {}, mistakes: {}, math: { topics, rounds } });

  it("counts a day with only Math, by an answer or a Clock Lesson visit", () => {
    expect(playedOn(mathDay({ "add-subtract-10": { answers: 3, correct: 2 } }, {}))).toBe(true);
    expect(playedOn(mathDay({}, { "clock-lesson": 1 }))).toBe(true);
    expect(playedOn(mathDay({}, {}))).toBe(false);
    expect(playedOn({ levels: {}, rounds: {}, mistakes: {} })).toBe(false);
  });
});
