import { describe, it, expect } from "vitest";
import { afterRead } from "./family/progress";
import type { ChildState, FamilyState } from "./family/transport";

const child = (id: string, progress: ChildState["progress"], mockTests: ChildState["mockTests"] = {}): ChildState => ({
  child: { id, nickname: id, emoji: "🧒", activeListId: null, listLocked: false }, progress, mockTests,
});
const state = (...children: ChildState[]): FamilyState => ({ role: "child", children, lists: [], wordBank: { added: {}, edits: {} } });
const result = (score: number) => ({ score, total: 3, date: "2026-11-01T00:00:00Z", wrong: [] });

describe("a Play Device reading its Family", () => {
  it("takes the server's progress, except for its own writes the read may not include yet", () => {
    const read = state(child("noa", { cat: 0, dog: 2 }, { l1: result(1) }));
    const own = state(child("noa", { cat: 2, dog: 0, sun: 1 }, { l1: result(3) }));
    const kept = afterRead(read, own, [{ childId: "noa", kind: "word", word: "dog", correctStreak: 0 }, { childId: "noa", kind: "word", word: "sun", correctStreak: 1 }]).children[0];
    expect(kept.progress).toEqual({ cat: 0, dog: 0, sun: 1 });
    expect(kept.mockTests).toEqual({ l1: result(1) });

    expect(afterRead(read, own, [{ childId: "noa", kind: "mockTest", listId: "l1", score: 3, total: 3, wrong: [] }]).children[0].mockTests).toEqual({ l1: result(3) });
  });

  it("keeps a write's value only on the Child it was given for", () => {
    const read = state(child("noa", { dog: 2 }), child("tom", { dog: 2 }));
    const own = state(child("noa", { dog: 0 }), child("tom", { dog: 0 }));
    const [noa, tom] = afterRead(read, own, [{ childId: "tom", kind: "word", word: "dog", correctStreak: 0 }]).children;
    expect(noa.progress).toEqual({ dog: 2 });
    expect(tom.progress).toEqual({ dog: 0 });
  });
});
