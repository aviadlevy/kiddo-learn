import { describe, it, expect } from "vitest";
import { activeListIdOf } from "./family/wordLists";
import type { FamilyState, Membership, WordList } from "./family/transport";

const list = (id: string, words: string[]): WordList => ({ id, name: id, testDate: null, words, updatedAt: "" });
const lists = [list("a", ["cat", "dog"]), list("b", ["sun", "moon"]), list("tiny", ["sun"])];
/** A device whose Parent chose list "a", optionally locked, and whose Child picked `pick` (undefined: no pick). */
const device = (role: FamilyState["role"], listLocked: boolean, pick?: string | null): Membership => ({
  code: "x",
  shareCodes: {},
  playingChildId: role === "child" ? "c" : null,
  state: { role, children: [{ child: { id: "c", nickname: "Noa", emoji: "🧒", activeListId: "a", listLocked }, progress: {}, mockTests: {} }], lists, wordBank: { added: {}, edits: {} } },
  ...(pick !== undefined && { listPick: { listId: pick } }),
});

describe("the Active List on a device", () => {
  it("is the Child's pick while unlocked, All Words included", () => {
    expect(activeListIdOf(device("child", false, "b"))).toBe("b");
    expect(activeListIdOf(device("child", false, null))).toBeNull();
  });

  it("is the Parent's choice when locked, with no pick, or when the pick is gone or too small", () => {
    expect(activeListIdOf(device("child", true, "b"))).toBe("a");
    expect(activeListIdOf(device("child", false))).toBe("a");
    expect(activeListIdOf(device("child", false, "deleted"))).toBe("a");
    expect(activeListIdOf(device("child", false, "tiny"))).toBe("a");
  });

  it("is always the Parent's choice on a Parent Device", () => {
    expect(activeListIdOf(device("parent", false, "b"))).toBe("a");
  });
});
