import { describe, it, expect } from "vitest";
import { afterRead } from "./family/progress";
import type { FamilyState } from "./family/transport";

const state = (progress: FamilyState["progress"], mockTests: FamilyState["mockTests"] = {}): FamilyState => ({
  role: "child", child: { id: "c", nickname: "Noa", activeListId: null, listLocked: false }, lists: [], wordBank: { added: {}, edits: {} }, progress, mockTests,
});
const result = (score: number) => ({ score, total: 3, date: "2026-11-01T00:00:00Z", wrong: [] });

describe("a Child Device reading its Family", () => {
  it("takes the server's progress, except for its own writes the read may not include yet", () => {
    const read = state({ cat: 0, dog: 2 }, { l1: result(1) });
    const own = state({ cat: 2, dog: 0, sun: 1 }, { l1: result(3) });
    const kept = afterRead(read, own, [{ kind: "word", word: "dog", correctStreak: 0 }, { kind: "word", word: "sun", correctStreak: 1 }]);
    expect(kept.progress).toEqual({ cat: 0, dog: 0, sun: 1 });
    expect(kept.mockTests).toEqual({ l1: result(1) });

    expect(afterRead(read, own, [{ kind: "mockTest", listId: "l1", score: 3, total: 3, wrong: [] }]).mockTests).toEqual({ l1: result(3) });
  });
});
