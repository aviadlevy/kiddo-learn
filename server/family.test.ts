// @vitest-environment node
import { describe, it, expect } from "vitest";
import { memoryKV, callApi } from "./testServer";
import { vocabularyWords } from "../src/data/learningData";
import { MATH_ROUND_IDS, TOPIC_IDS } from "../src/math/topicIds";

async function createFamily(api: ReturnType<typeof callApi>, nickname = "Jane") {
  const res = await api("POST", "/api/family", { body: JSON.stringify({ nickname }) });
  expect(res.status).toBe(201);
  return (await res.json()) as { parentCode: string; childCode: string };
}

type ChildRead = { child: { id: string; nickname: string; emoji: string; activeListId: string | null; listLocked: boolean }; progress: Record<string, number>; mockTests: Record<string, unknown>; mockTestHistory?: Record<string, { score: number }[]>; activity?: Record<string, unknown>; correctTotals?: Record<string, number> };
const readFamily = async (api: ReturnType<typeof callApi>, code: string) =>
  (await (await api("GET", "/api/family", { code })).json()) as { role: string; children: ChildRead[] } & Record<string, unknown>;

/** The first Child's id, which a Parent Code write names. */
const firstChildId = async (api: ReturnType<typeof callApi>, code: string) => (await readFamily(api, code)).children[0].child.id;

/** Adds a Child with the Parent Code and returns their id. */
async function addChild(api: ReturnType<typeof callApi>, parentCode: string, nickname = "John", emoji = "🦊") {
  const res = await api("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname, emoji }) });
  expect(res.status).toBe(201);
  const { children } = (await res.json()) as { children: ChildRead[] };
  return children[children.length - 1].child.id;
}

describe("Managing Children", () => {
  async function setup() {
    const kv = memoryKV();
    const api = callApi(kv);
    const codes = await createFamily(api);
    return { kv, api, ...codes };
  }

  it("the Parent adds a Child, who starts on All Words, unlocked, with no progress; both codes read them", async () => {
    const { api, parentCode, childCode } = await setup();
    await addChild(api, parentCode, " John ", "🦊");
    const { children } = await readFamily(api, childCode);
    expect(children.map((c) => c.child)).toMatchObject([
      { nickname: "Jane" },
      { nickname: "John", emoji: "🦊", activeListId: null, listLocked: false },
    ]);
    expect(children[1]).toMatchObject({ progress: {}, mockTests: {} });
  });

  it("the Parent renames a Child and changes their emoji, and the Play Device sees it", async () => {
    const { api, parentCode, childCode } = await setup();
    const johnId = await addChild(api, parentCode);
    const res = await api("PUT", `/api/family/children/${johnId}`, { code: parentCode, body: JSON.stringify({ nickname: "Johnny", emoji: "🐯" }) });
    expect(res.status).toBe(200);
    expect((await readFamily(api, childCode)).children.map((c) => c.child)).toMatchObject([
      { nickname: "Jane" },
      { nickname: "Johnny", emoji: "🐯" },
    ]);
  });

  it("removing a Child deletes them with all their data, and leaves the other Children alone", async () => {
    const { kv, api, parentCode, childCode } = await setup();
    const created = await api("POST", "/api/family/lists", { code: parentCode, body: JSON.stringify({ name: "T", testDate: null, words: ["cat", "dog"] }) });
    const listId = ((await created.json()) as { list: { id: string } }).list.id;
    const johnId = await addChild(api, parentCode);
    for (const childId of [await firstChildId(api, parentCode), johnId]) {
      const put = (path: string, body: object) => api("PUT", path, { code: childCode, body: JSON.stringify({ ...body, childId }) });
      await put("/api/family/progress", { word: "cat", correctStreak: 0 });
      await put("/api/family/mock-test", { listId, score: 2, total: 2, wrong: [] });
      await put("/api/family/activity", { date: "2026-11-08", levels: {}, rounds: { match: 1 }, mistakes: {}, correctTotal: 3 });
    }

    expect((await api("DELETE", `/api/family/children/${johnId}`, { code: parentCode })).status).toBe(200);

    const { children } = await readFamily(api, parentCode);
    expect(children).toMatchObject([{ child: { nickname: "Jane" }, progress: { cat: 0 }, mockTests: { [listId]: {} }, activity: { "2026-11-08": {} } }]);
    expect(kv.keys()).not.toContainEqual(expect.stringContaining(johnId));
    // A Child removed is gone for good: nothing more can be written for them.
    expect((await api("PUT", "/api/family/progress", { code: childCode, body: JSON.stringify({ childId: johnId, word: "cat", correctStreak: 1 }) })).status).toBe(404);
  });

  it("refuses removing the last Child", async () => {
    const { api, parentCode } = await setup();
    const janeId = (await readFamily(api, parentCode)).children[0].child.id;
    expect((await api("DELETE", `/api/family/children/${janeId}`, { code: parentCode })).status).toBe(409);
    expect((await readFamily(api, parentCode)).children).toHaveLength(1);
  });

  it("refuses a ninth Child", async () => {
    const { api, parentCode } = await setup();
    for (let i = 2; i <= 8; i++) await addChild(api, parentCode, `Kid ${i}`);
    const res = await api("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname: "Kid 9", emoji: "🐙" }) });
    expect(res.status).toBe(413);
    expect((await readFamily(api, parentCode)).children).toHaveLength(8);
  });

  it.each([
    ["a blank nickname", { nickname: "  ", emoji: "🦊" }],
    ["an over-long nickname", { nickname: "x".repeat(31), emoji: "🦊" }],
    ["no emoji", { nickname: "John" }],
    ["an emoji that is text", { nickname: "John", emoji: "fox" }],
    ["an emoji with text", { nickname: "John", emoji: "🦊fox" }],
    ["an emoji that is not text", { nickname: "John", emoji: 7 }],
    ["too many emoji", { nickname: "John", emoji: "🦊".repeat(9) }],
  ])("refuses adding or changing a Child with %s", async (_, body) => {
    const { api, parentCode } = await setup();
    const janeId = (await readFamily(api, parentCode)).children[0].child.id;
    expect((await api("POST", "/api/family/children", { code: parentCode, body: JSON.stringify(body) })).status).toBe(400);
    expect((await api("PUT", `/api/family/children/${janeId}`, { code: parentCode, body: JSON.stringify(body) })).status).toBe(400);
    expect((await readFamily(api, parentCode)).children).toMatchObject([{ child: { nickname: "Jane", emoji: "🧒" } }]);
  });

  it("accepts an emoji with a skin tone or joined from several", async () => {
    const { api, parentCode } = await setup();
    for (const emoji of ["👍🏽", "🧑‍🚀", "❤️"]) await addChild(api, parentCode, "John", emoji);
  });

  it("only the Parent Code manages Children: the Play Code gets 403 and nothing changes", async () => {
    const { api, parentCode, childCode } = await setup();
    const johnId = await addChild(api, parentCode);
    const body = JSON.stringify({ nickname: "Boss", emoji: "😈" });
    expect((await api("POST", "/api/family/children", { code: childCode, body })).status).toBe(403);
    expect((await api("PUT", `/api/family/children/${johnId}`, { code: childCode, body })).status).toBe(403);
    expect((await api("DELETE", `/api/family/children/${johnId}`, { code: childCode })).status).toBe(403);
    expect((await readFamily(api, parentCode)).children.map((c) => c.child.nickname)).toEqual(["Jane", "John"]);
  });

  it("answers 404 for changing or removing a Child not in the Family", async () => {
    const { api, parentCode } = await setup();
    const other = await createFamily(api);
    const theirId = (await readFamily(api, other.parentCode)).children[0].child.id;
    await addChild(api, parentCode);
    for (const id of [theirId, "zzzzzzzz"]) {
      expect((await api("PUT", `/api/family/children/${id}`, { code: parentCode, body: JSON.stringify({ nickname: "X", emoji: "🦊" }) })).status).toBe(404);
      expect((await api("DELETE", `/api/family/children/${id}`, { code: parentCode })).status).toBe(404);
    }
    expect((await readFamily(api, other.parentCode)).children).toMatchObject([{ child: { nickname: "Jane" } }]);
  });

  it("the Parent sets a Grade when adding a Child and changes it later; both codes read it", async () => {
    const { api, parentCode, childCode } = await setup();
    const add = await api("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname: "John", emoji: "🦊", grade: 1 }) });
    const johnId = ((await add.json()) as { children: ChildRead[] }).children[1].child.id;
    expect((await readFamily(api, childCode)).children[1].child).toMatchObject({ nickname: "John", grade: 1 });

    await api("PUT", `/api/family/children/${johnId}`, { code: parentCode, body: JSON.stringify({ nickname: "John", emoji: "🦊", grade: 4 }) });
    expect((await readFamily(api, childCode)).children[1].child).toMatchObject({ grade: 4 });

    // An older app's edit sends no Grade and keeps the one set.
    await api("PUT", `/api/family/children/${johnId}`, { code: parentCode, body: JSON.stringify({ nickname: "Johnny", emoji: "🦊" }) });
    expect((await readFamily(api, childCode)).children[1].child).toMatchObject({ nickname: "Johnny", grade: 4 });
  });

  it("a Child added without a Grade, as an older app does, has none", async () => {
    const { api, parentCode, childCode } = await setup();
    await addChild(api, parentCode);
    const { children } = await readFamily(api, childCode);
    expect(children.map((c) => "grade" in c.child)).toEqual([false, false]);
  });

  it.each([0, 7, 2.5, "3", null])("refuses a Grade of %j", async (grade) => {
    const { api, parentCode } = await setup();
    const janeId = await firstChildId(api, parentCode);
    const body = JSON.stringify({ nickname: "John", emoji: "🦊", grade });
    expect((await api("POST", "/api/family/children", { code: parentCode, body })).status).toBe(400);
    expect((await api("PUT", `/api/family/children/${janeId}`, { code: parentCode, body })).status).toBe(400);
    expect((await readFamily(api, parentCode)).children).toHaveLength(1);
    expect("grade" in (await readFamily(api, parentCode)).children[0].child).toBe(false);
  });

  it("only the Parent Code sets a Grade", async () => {
    const { api, parentCode, childCode } = await setup();
    const janeId = await firstChildId(api, parentCode);
    expect((await api("PUT", `/api/family/children/${janeId}`, { code: childCode, body: JSON.stringify({ nickname: "Jane", emoji: "🧒", grade: 6 }) })).status).toBe(403);
    expect("grade" in (await readFamily(api, parentCode)).children[0].child).toBe(false);
  });

  it("a Child record saved without an emoji reads with the default one", async () => {
    const { kv, api, parentCode } = await setup();
    const familyId = parentCode.replace(/-/g, "").slice(0, 8);
    const janeId = (await readFamily(api, parentCode)).children[0].child.id;
    // As saved before Children had emoji.
    await kv.put(`family:${familyId}:child:${janeId}`, JSON.stringify({ id: janeId, nickname: "Jane", activeListId: null, listLocked: false }));
    expect((await readFamily(api, parentCode)).children[0].child).toMatchObject({ nickname: "Jane", emoji: "🧒" });
  });
});

describe("Several Children", () => {
  async function setup() {
    const kv = memoryKV();
    const api = callApi(kv);
    const codes = await createFamily(api);
    const created = await api("POST", "/api/family/lists", { code: codes.parentCode, body: JSON.stringify({ name: "T", testDate: null, words: ["cat", "dog"] }) });
    const listId = ((await created.json()) as { list: { id: string } }).list.id;
    const johnId = await addChild(api, codes.parentCode);
    const put = (path: string, body: object, code = codes.childCode) => api("PUT", path, { code, body: JSON.stringify(body) });
    return { api, ...codes, listId, johnId, put };
  }

  it("the Family read lists every Child, each with their own progress and latest Mock Test Results", async () => {
    const { api, childCode, listId, johnId, put } = await setup();
    expect((await put("/api/family/progress", { childId: johnId, word: "cat", correctStreak: 0 })).status).toBe(204);
    expect((await put("/api/family/mock-test", { childId: johnId, listId, score: 2, total: 2, wrong: [] })).status).toBe(204);

    const { children } = await readFamily(api, childCode);
    expect(children.map((c) => c.child.nickname)).toEqual(["Jane", "John"]);
    expect(children[0]).toMatchObject({ progress: {}, mockTests: {} });
    expect(children[1]).toMatchObject({ progress: { cat: 0 }, mockTests: { [listId]: { score: 2 } } });
    expect(children[1]).not.toHaveProperty("mockTestHistory");
    expect(children[1]).not.toHaveProperty("activity");
  });

  it("a Parent's read carries each Child's own Mock Test history and Daily Activity", async () => {
    const { api, parentCode, listId, johnId, put } = await setup();
    await put("/api/family/mock-test", { listId, score: 1, total: 2, wrong: ["cat"] });
    await put("/api/family/activity", { childId: johnId, date: "2026-11-08", levels: {}, rounds: { match: 1 }, mistakes: {} });

    const [jane, john] = (await readFamily(api, parentCode)).children;
    expect(jane).toMatchObject({ mockTestHistory: { [listId]: [{ score: 1 }] }, activity: {} });
    expect(john).toMatchObject({ mockTestHistory: {}, activity: { "2026-11-08": { rounds: { match: 1 } } } });
  });

  it("a Play Code write with no Child id applies to the first Child, as an old app's queued writes do", async () => {
    const { api, parentCode, put } = await setup();
    expect((await put("/api/family/progress", { word: "dog", correctStreak: 1 })).status).toBe(204);
    const [jane, john] = (await readFamily(api, parentCode)).children;
    expect(jane.progress).toEqual({ dog: 1 });
    expect(john.progress).toEqual({});
  });

  it.each([
    ["progress", "/api/family/progress", { word: "dog", correctStreak: 1 }],
    ["Set Active List", "/api/family/active", { listId: null, locked: true }],
  ])("refuses %s with the Parent Code and no Child id", async (_, path, body) => {
    const { api, parentCode, put } = await setup();
    expect((await put(path, body, parentCode)).status).toBe(400);
    for (const { progress, child } of (await readFamily(api, parentCode)).children) {
      expect(progress).toEqual({});
      expect(child.listLocked).toBe(false);
    }
  });

  it("Set Active List applies to the Child named", async () => {
    const { api, parentCode, listId, johnId, put } = await setup();
    expect((await put("/api/family/active", { childId: johnId, listId, locked: true }, parentCode)).status).toBe(200);
    const [jane, john] = (await readFamily(api, parentCode)).children;
    expect(jane.child).toMatchObject({ activeListId: null, listLocked: false });
    expect(john.child).toMatchObject({ activeListId: listId, listLocked: true });
  });

  it.each([
    ["progress", "/api/family/progress", { word: "cat", correctStreak: 0 }, "child"],
    ["a Mock Test Result", "/api/family/mock-test", { score: 2, total: 2, wrong: [] }, "child"],
    ["Daily Activity", "/api/family/activity", { date: "2026-11-08", levels: {}, rounds: {}, mistakes: {} }, "child"],
    ["Set Active List", "/api/family/active", { listId: null }, "parent"],
  ])("answers 404 for %s for a Child not in the Family", async (_, path, body, role) => {
    const { api, parentCode, childCode, listId, put } = await setup();
    const code = role === "parent" ? parentCode : childCode;
    for (const childId of ["zzzzzzzz", 7, "../x"]) {
      expect((await put(path, { ...body, listId: "listId" in body ? body.listId : listId, childId }, code)).status).toBe(404);
    }
    const [jane, john] = (await readFamily(api, parentCode)).children;
    expect([jane.progress, john.progress, jane.mockTests, john.mockTests]).toEqual([{}, {}, {}, {}]);
  });

  it("saving a list too short is refused when it is any Child's Active List, not only the first's", async () => {
    const { api, parentCode, listId, johnId, put } = await setup();
    await put("/api/family/active", { childId: johnId, listId }, parentCode);
    expect((await put(`/api/family/lists/${listId}`, { name: "T", testDate: null, words: ["cat"] }, parentCode)).status).toBe(409);
    expect((await readFamily(api, parentCode)).lists).toMatchObject([{ words: ["cat", "dog"] }]);
  });

  it("deleting a Word List resets it for every Child who had it and removes every Child's Mock Test history for it", async () => {
    const { api, parentCode, listId, johnId, put } = await setup();
    const other = await api("POST", "/api/family/lists", { code: parentCode, body: JSON.stringify({ name: "U", testDate: null, words: ["cat", "dog"] }) });
    const otherId = ((await other.json()) as { list: { id: string } }).list.id;
    for (const childId of [await firstChildId(api, parentCode), johnId]) {
      await put("/api/family/active", { childId, listId, locked: true }, parentCode);
      await put("/api/family/mock-test", { childId, listId, score: 2, total: 2, wrong: [] });
      await put("/api/family/mock-test", { childId, listId: otherId, score: 1, total: 2, wrong: ["cat"] });
    }

    expect((await api("DELETE", `/api/family/lists/${listId}`, { code: parentCode })).status).toBe(200);

    for (const { child, mockTests, mockTestHistory } of (await readFamily(api, parentCode)).children) {
      expect(child.activeListId).toBeNull();
      expect(Object.keys(mockTests)).toEqual([otherId]);
      expect(Object.keys(mockTestHistory ?? {})).toEqual([otherId]);
    }
  });

  it("renaming or merging a Word moves every Child's progress on it", async () => {
    const { api, parentCode, johnId, put } = await setup();
    await put("/api/family/progress", { word: "dog", correctStreak: 2 });
    await put("/api/family/progress", { word: "cat", correctStreak: 0 });
    await put("/api/family/progress", { childId: johnId, word: "dog", correctStreak: 1 });
    await put("/api/family/progress", { childId: johnId, word: "cat", correctStreak: 2 });

    expect((await put("/api/family/progress/move", { from: "dog", to: "cat" }, parentCode)).status).toBe(200);

    // A merge keeps the lower count, whichever Word held it.
    const [jane, john] = (await readFamily(api, parentCode)).children;
    expect(jane.progress).toEqual({ cat: 0 });
    expect(john.progress).toEqual({ cat: 1 });
  });
});

describe("Concurrent Parent writes", () => {
  it("every one of several Word Lists and Children created at once persists", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    const post = (path: "/api/family/lists" | "/api/family/children", body: object) => api("POST", path, { code: parentCode, body: JSON.stringify(body) });
    const responses = await Promise.all([
      ...[1, 2, 3, 4, 5].map((n) => post("/api/family/lists", { name: `List ${n}`, testDate: null, words: ["cat"] })),
      ...[1, 2, 3, 4].map((n) => post("/api/family/children", { nickname: `Kid ${n}`, emoji: "🦊" })),
    ]);
    expect(responses.map((r) => r.status)).toEqual([201, 201, 201, 201, 201, 201, 201, 201, 201]);
    const family = await readFamily(api, parentCode);
    expect((family.lists as { name: string }[]).map((l) => l.name).sort()).toEqual(["List 1", "List 2", "List 3", "List 4", "List 5"]);
    expect(family.children.map((c) => c.child.nickname).sort()).toEqual(["Jane", "Kid 1", "Kid 2", "Kid 3", "Kid 4"]);
  });

  it("a Child added while the codes are reset keeps both: the new Child, and only the new codes working", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    const [added, reset] = await Promise.all([
      api("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname: "John", emoji: "🦊" }) }),
      api("POST", "/api/family/codes", { code: parentCode }),
    ]);
    expect([added.status, reset.status]).toEqual([201, 200]);
    const codes = (await reset.json()) as { parentCode: string };
    expect((await api("GET", "/api/family", { code: parentCode })).status).toBe(401);
    expect((await readFamily(api, codes.parentCode)).children.map((c) => c.child.nickname)).toEqual(["Jane", "John"]);
  });
});

describe("Family sync API", () => {
  it("creates a Family that either code can read", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);

    const asParent = await api("GET", "/api/family", { code: parentCode });
    expect(await asParent.json()).toMatchObject({ role: "parent", children: [{ child: { nickname: "Jane" } }] });
    const asChild = await api("GET", "/api/family", { code: childCode });
    expect(await asChild.json()).toMatchObject({ role: "child", children: [{ child: { nickname: "Jane" } }] });
  });

  it("accepts a typed code with spaces and capitals", async () => {
    const api = callApi(memoryKV());
    const { childCode } = await createFamily(api);
    const typed = ` ${childCode.toUpperCase().replace(/-/g, " ")} `;
    expect((await api("GET", "/api/family", { code: typed })).status).toBe(200);
  });

  it.each([
    ["no code", undefined],
    ["a malformed code", "nope"],
    ["a code for no Family", "aaaa-aaaa-aaaa-aaaa-aaaa-aaaa-aaaa"],
  ])("rejects %s", async (_, code) => {
    const api = callApi(memoryKV());
    await createFamily(api);
    expect((await api("GET", "/api/family", { code })).status).toBe(401);
  });

  it("rejects a wrong secret for a real Family", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    const forged = parentCode.slice(0, -1) + (parentCode.endsWith("0") ? "1" : "0");
    expect((await api("GET", "/api/family", { code: forged })).status).toBe(401);
  });

  it("names the first Child with the emoji the Parent picked, or the default one when the app sends none", async () => {
    const api = callApi(memoryKV());
    const picked = await (await api("POST", "/api/family", { body: JSON.stringify({ nickname: "Jane", emoji: "🐼" }) })).json();
    expect(picked).toMatchObject({ family: { children: [{ child: { nickname: "Jane", emoji: "🐼" } }] } });
    const { parentCode } = await createFamily(api);
    expect((await readFamily(api, parentCode)).children[0].child.emoji).toBe("🧒");
  });

  it("gives the first Child the Grade the Parent picked, or none when the app sends none", async () => {
    const api = callApi(memoryKV());
    const picked = await (await api("POST", "/api/family", { body: JSON.stringify({ nickname: "Jane", grade: 3 }) })).json();
    expect(picked).toMatchObject({ family: { children: [{ child: { nickname: "Jane", grade: 3 } }] } });
    expect((await readFamily(api, picked.parentCode)).children[0].child).toMatchObject({ grade: 3 });
    const { parentCode } = await createFamily(api);
    expect((await readFamily(api, parentCode)).children[0].child).not.toHaveProperty("grade");
  });

  it.each([
    ["a Grade that isn't 1-6", JSON.stringify({ nickname: "Jane", grade: 7 }), 400],
    ["an emoji that is text", JSON.stringify({ nickname: "Jane", emoji: "hi" }), 400],
    ["not JSON", "{nope", 400],
    ["a JSON array", "[]", 400],
    ["a missing nickname", "{}", 400],
    ["a blank nickname", JSON.stringify({ nickname: "   " }), 400],
    ["an over-long nickname", JSON.stringify({ nickname: "x".repeat(31) }), 400],
    ["a nickname that is not text", JSON.stringify({ nickname: 7 }), 400],
    ["an oversized body", JSON.stringify({ nickname: "Jane", pad: "x".repeat(9000) }), 413],
    // Only the Daily Activity write may pass 4 KB.
    ["a body past 4 KB", JSON.stringify({ nickname: "Jane", pad: "x".repeat(4100) }), 413],
  ])("rejects a create with %s", async (_, body, status) => {
    const api = callApi(memoryKV());
    const res = await api("POST", "/api/family", { body });
    expect(res.status).toBe(status);
    expect(Object.keys(await res.json())).toEqual(["error"]);
  });

  it("rejects an oversized body by its declared length before reading it", async () => {
    const api = callApi(memoryKV());
    const res = await api("POST", "/api/family", { body: "{}", headers: { "Content-Length": "999999" } });
    expect(res.status).toBe(413);
  });

  it("never returns the code hashes", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    expect(await (await api("GET", "/api/family", { code: parentCode })).text()).not.toMatch(/hash|[0-9a-f]{64}/i);
  });
});

describe("Word Lists API", () => {
  const list = (name: string, words: string[], testDate: string | null = null) => JSON.stringify({ name, testDate, words });

  async function setup() {
    const api = callApi(memoryKV());
    const codes = await createFamily(api);
    // The first Child, as a single-Child Family reads them.
    const read = async (code = codes.childCode) => {
      const { lists, children } = await readFamily(api, code);
      return { lists: lists as { id: string; name: string; testDate: string | null; words: string[]; updatedAt: string }[], child: children[0].child };
    };
    const create = async (body: string) => {
      const res = await api("POST", "/api/family/lists", { code: codes.parentCode, body });
      expect(res.status).toBe(201);
      return ((await res.json()) as { list: { id: string } }).list.id;
    };
    const childId = await firstChildId(api, codes.parentCode);
    return { api, ...codes, childId, read, create };
  }

  it("a new Family has no Word Lists and plays All Words", async () => {
    const { read } = await setup();
    expect(await read()).toMatchObject({ lists: [], child: { activeListId: null } });
  });

  it("the Parent Code creates a Word List that both codes read, keyed by lowercased English", async () => {
    const { read, create } = await setup();
    const id = await create(list(" Test Nov 5 ", ["Dog", " pencil case ", "dog"], "2026-11-05"));
    const { lists } = await read();
    expect(lists).toEqual([{ id, name: "Test Nov 5", testDate: "2026-11-05", words: ["dog", "pencil case"], updatedAt: expect.any(String) }]);
  });

  it("refuses Word List writes with the Play Code", async () => {
    const { api, childCode, read, create } = await setup();
    expect((await api("POST", "/api/family/lists", { code: childCode, body: list("x", ["a", "b"]) })).status).toBe(403);
    const id = await create(list("Mine", ["cat", "dog"]));
    expect((await api("PUT", `/api/family/lists/${id}`, { code: childCode, body: list("Hacked", ["a", "b"]) })).status).toBe(403);
    expect((await api("DELETE", `/api/family/lists/${id}`, { code: childCode })).status).toBe(403);
    expect((await api("PUT", "/api/family/active", { code: childCode, body: JSON.stringify({ listId: id }) })).status).toBe(403);
    expect(await read()).toMatchObject({ lists: [{ name: "Mine" }], child: { activeListId: null } });
  });

  it("resolves two saves of the same Word List as last-save-wins, leaving other lists alone", async () => {
    const { api, parentCode, read, create } = await setup();
    const a = await create(list("A", ["cat", "dog"]));
    const b = await create(list("B", ["sun", "moon"]));
    await api("PUT", `/api/family/lists/${a}`, { code: parentCode, body: list("A from Mom", ["cat", "dog", "fish"]) });
    await api("PUT", `/api/family/lists/${a}`, { code: parentCode, body: list("A from Dad", ["cat", "bird"]) });
    const { lists } = await read();
    expect(lists.map((l) => [l.id, l.name, l.words])).toEqual([[a, "A from Dad", ["cat", "bird"]], [b, "B", ["sun", "moon"]]]);
  });

  it("makes a Word List active, refusing one with fewer than 2 Words", async () => {
    const { api, parentCode, childId, read, create } = await setup();
    const one = await create(list("One", ["cat"]));
    const two = await create(list("Two", ["cat", "dog"]));
    expect((await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: one }) })).status).toBe(409);
    expect((await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: two }) })).status).toBe(200);
    expect((await read()).child.activeListId).toBe(two);
    // The Active List can't be cut below 2 Words either.
    expect((await api("PUT", `/api/family/lists/${two}`, { code: parentCode, body: list("Two", ["cat"]) })).status).toBe(409);
  });

  it("deleting the Active List falls back to All Words", async () => {
    const { api, parentCode, childId, read, create } = await setup();
    const id = await create(list("Two", ["cat", "dog"]));
    await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: id }) });
    expect((await api("DELETE", `/api/family/lists/${id}`, { code: parentCode })).status).toBe(200);
    expect(await read()).toMatchObject({ lists: [], child: { activeListId: null } });
    expect((await api("PUT", `/api/family/lists/${id}`, { code: parentCode, body: list("Back", ["a", "b"]) })).status).toBe(404);
  });

  it("renaming the Child keeps the Active List", async () => {
    const { api, parentCode, childId, read, create } = await setup();
    const id = await create(list("Two", ["cat", "dog"]));
    await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: id }) });
    await api("PUT", `/api/family/children/${childId}`, { code: parentCode, body: JSON.stringify({ nickname: "Janie", emoji: "🐼" }) });
    expect((await read()).child).toMatchObject({ nickname: "Janie", activeListId: id });
  });

  it.each([
    ["a blank name", list("  ", ["a", "b"])],
    ["an over-long name", list("x".repeat(41), ["a", "b"])],
    ["a bad Test Date", list("T", ["a", "b"], "Nov 5")],
    ["a Test Date that doesn't exist", list("T", ["a", "b"], "2026-02-30")],
    ["words that are not a list", JSON.stringify({ name: "T", words: "cat" })],
    ["a blank Word", list("T", ["cat", " "])],
    ["a Word that is not text", JSON.stringify({ name: "T", words: ["cat", 7] })],
    ["too many Words", list("T", Array.from({ length: 101 }, (_, i) => `w${i}`))],
  ])("rejects a Word List with %s", async (_, body) => {
    const { api, parentCode } = await setup();
    expect((await api("POST", "/api/family/lists", { code: parentCode, body })).status).toBe(400);
  });

  it("answers 404 for an unknown list id", async () => {
    const { api, parentCode, childId } = await setup();
    expect((await api("PUT", "/api/family/lists/zzzzzzzz", { code: parentCode, body: list("T", ["a", "b"]) })).status).toBe(404);
    expect((await api("DELETE", "/api/family/lists/../../x", { code: parentCode })).status).toBe(404);
    expect((await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: "zzzzzzzz" }) })).status).toBe(404);
  });

  it("rejects making a list active without saying which", async () => {
    const { api, parentCode } = await setup();
    expect((await api("PUT", "/api/family/active", { code: parentCode, body: "{}" })).status).toBe(400);
  });

  it("a new Family's Active List is unlocked; the Parent locks it, and a later pick without `locked` keeps the lock", async () => {
    const { api, parentCode, childId, read, create } = await setup();
    expect((await read()).child.listLocked).toBe(false);
    const id = await create(list("Two", ["cat", "dog"]));
    expect((await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: id, locked: true }) })).status).toBe(200);
    expect((await read()).child).toMatchObject({ activeListId: id, listLocked: true });
    await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: null }) });
    expect((await read()).child).toMatchObject({ activeListId: null, listLocked: true });
    await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: null, locked: false }) });
    expect((await read()).child.listLocked).toBe(false);
  });

  it("rejects a lock that is not true or false", async () => {
    const { api, parentCode, childId } = await setup();
    expect((await api("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: null, locked: "yes" }) })).status).toBe(400);
  });
});

describe("Word Bank API", () => {
  const rocket = { english: "Rocket", hebrew: "חללית", emoji: "🚀", category: "Custom" };
  const write = (kind: string, key: string, word: object | null) => JSON.stringify({ kind, key, word });

  async function setup() {
    const api = callApi(memoryKV());
    const codes = await createFamily(api);
    const read = async () => ((await (await api("GET", "/api/family", { code: codes.childCode })).json()) as {
      wordBank: { added: Record<string, unknown>; edits: Record<string, unknown> };
    }).wordBank;
    return { api, ...codes, read };
  }

  it("a new Family has an empty Word Bank delta", async () => {
    const { read } = await setup();
    expect(await read()).toEqual({ added: {}, edits: {} });
  });

  it("the Parent Code adds, edits and deletes Words, each keyed by lowercased English, and the Play Code reads them", async () => {
    const { api, parentCode, read } = await setup();
    const puppy = { english: "Puppy", hebrew: "כלבלב", emoji: "🐶", category: "Animals" };
    expect((await api("PUT", "/api/family/words", { code: parentCode, body: write("added", "rocket", rocket) })).status).toBe(200);
    expect((await api("PUT", "/api/family/words", { code: parentCode, body: write("edits", "dog", puppy) })).status).toBe(200);
    expect(await read()).toEqual({ added: { rocket }, edits: { dog: puppy } });
    expect((await api("PUT", "/api/family/words", { code: parentCode, body: write("added", "rocket", null) })).status).toBe(200);
    expect(await read()).toEqual({ added: {}, edits: { dog: puppy } });
  });

  it("a Word Bank write needs the Parent Code", async () => {
    const { api, childCode, read } = await setup();
    expect((await api("PUT", "/api/family/words", { code: childCode, body: write("added", "rocket", rocket) })).status).toBe(403);
    expect((await api("PUT", "/api/family/words", { code: childCode, body: write("added", "rocket", null) })).status).toBe(403);
    expect((await api("PUT", "/api/family/words", { body: write("added", "rocket", rocket) })).status).toBe(401);
    expect(await read()).toEqual({ added: {}, edits: {} });
  });

  it.each([
    ["a blank English", "added", "x", { ...rocket, english: " " }],
    ["no Hebrew", "added", "rocket", { ...rocket, hebrew: "" }],
    ["an emoji that is not text", "added", "rocket", { ...rocket, emoji: 7 }],
    ["an added key that isn't its English", "added", "comet", rocket],
    ["an unknown kind", "other", "rocket", rocket],
    ["a key that is not lowercased", "edits", "Dog", rocket],
    ["an over-long English", "added", "x".repeat(61), { ...rocket, english: "x".repeat(61) }],
    ["a Hebrew English", "added", "כלב", { ...rocket, english: "כלב" }],
    ["an emoji English", "added", "🐶", { ...rocket, english: "🐶" }],
    ["an English mixing in an emoji", "added", "dog🐶", { ...rocket, english: "Dog🐶" }],
    ["an English with digits", "added", "r2d2", { ...rocket, english: "R2D2" }],
    ["an English with punctuation", "added", "rocket!", { ...rocket, english: "Rocket!" }],
    ["an English with two spaces between words", "added", "space  ship", { ...rocket, english: "Space  ship" }],
    ["a built-in Word edited to a non-English name", "edits", "dog", { ...rocket, english: "כלב" }],
    ["an edit to a key that isn't a built-in Word", "edits", "notaword", { ...rocket, english: "Notaword" }],
  ])("rejects a Word with %s", async (_, kind, key, word) => {
    const { api, parentCode, read } = await setup();
    expect((await api("PUT", "/api/family/words", { code: parentCode, body: write(kind, key, word) })).status).toBe(400);
    expect(await read()).toEqual({ added: {}, edits: {} });
  });

  it("accepts English with a space, an apostrophe or a hyphen inside", async () => {
    const { api, parentCode, read } = await setup();
    for (const english of ["Space Ship", "Don't", "X-ray"]) {
      const word = { ...rocket, english };
      expect((await api("PUT", "/api/family/words", { code: parentCode, body: write("added", english.toLowerCase(), word) })).status).toBe(200);
    }
    expect(Object.keys((await read()).added)).toEqual(["space ship", "don't", "x-ray"]);
  });

  it("refuses adding a Word a built-in Word already goes by, until that built-in Word is renamed", async () => {
    const { api, parentCode, read } = await setup();
    const dog = { english: "Dog", hebrew: "כלבלב", emoji: "🐕", category: "Animals" };
    const res = await api("PUT", "/api/family/words", { code: parentCode, body: write("added", "dog", dog) });
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("a built-in Word already has this English");
    expect(await read()).toEqual({ added: {}, edits: {} });

    // An edit that keeps the built-in Word's English still holds it.
    await api("PUT", "/api/family/words", { code: parentCode, body: write("edits", "dog", { ...dog, hebrew: "כלב" }) });
    expect((await api("PUT", "/api/family/words", { code: parentCode, body: write("added", "dog", dog) })).status).toBe(409);

    const puppy = { english: "Puppy", hebrew: "כלב", emoji: "🐶", category: "Animals" };
    await api("PUT", "/api/family/words", { code: parentCode, body: write("edits", "dog", puppy) });
    expect((await api("PUT", "/api/family/words", { code: parentCode, body: write("added", "dog", dog) })).status).toBe(200);
  });

  it("still deletes an edit to a key that isn't a built-in Word, so one saved before can be cleared", async () => {
    const { api, parentCode } = await setup();
    expect((await api("PUT", "/api/family/words", { code: parentCode, body: write("edits", "notaword", null) })).status).toBe(200);
  });

  describe("renaming carries the Child's progress over", () => {
    async function withProgress(streaks: Record<string, number>) {
      const s = await setup();
      await s.api("PUT", "/api/family/words", { code: s.parentCode, body: write("added", "puppy", { ...rocket, english: "Puppy" }) });
      await s.api("POST", "/api/family/lists", { code: s.parentCode, body: JSON.stringify({ name: "T", testDate: null, words: ["puppy", "doggy"] }) });
      for (const [word, correctStreak] of Object.entries(streaks)) {
        await s.api("PUT", "/api/family/progress", { code: s.childCode, body: JSON.stringify({ word, correctStreak }) });
      }
      const rename = (from: string, to: string, code = s.parentCode) =>
        s.api("PUT", "/api/family/progress/move", { code, body: JSON.stringify({ from, to }) });
      const progress = async () => ((await (await s.api("GET", "/api/family", { code: s.parentCode })).json()) as { children: { progress: unknown }[] }).children[0].progress;
      return { rename, progress, childCode: s.childCode };
    }

    it("moves a Word's progress to its new name", async () => {
      const { rename, progress } = await withProgress({ dog: 1 });
      expect((await rename("dog", "Puppy")).status).toBe(200);
      expect(await progress()).toEqual({ puppy: 1 });
    });

    it("needs the Parent Code", async () => {
      const { rename, progress, childCode } = await withProgress({ dog: 1 });
      expect((await rename("dog", "puppy", childCode)).status).toBe(403);
      expect(await progress()).toEqual({ dog: 1 });
    });
  });
});

describe("Progress API", () => {
  const answer = (word: string, correctStreak: number) => JSON.stringify({ word, correctStreak });

  async function setup() {
    const api = callApi(memoryKV());
    const codes = await createFamily(api);
    await api("POST", "/api/family/lists", { code: codes.parentCode, body: JSON.stringify({ name: "T", testDate: null, words: ["cat", "pencil case"] }) });
    const addWord = (english: string) => api("PUT", "/api/family/words", {
      code: codes.parentCode, body: JSON.stringify({ kind: "added", key: english.toLowerCase(), word: { english, hebrew: "מילה", emoji: "", category: "Custom" } }),
    });
    await addWord("pencil case");
    const progress = async (code = codes.parentCode) =>
      (await readFamily(api, code)).children[0].progress;
    return { api, ...codes, progress, addWord };
  }

  it("records progress only on a Word in the Word Bank: built-in, Parent-added, or a built-in's new name", async () => {
    const { api, parentCode, childCode, progress } = await setup();
    const puppy = { english: "Puppy", hebrew: "כלבלב", emoji: "🐶", category: "Animals" };
    await api("PUT", "/api/family/words", { code: parentCode, body: JSON.stringify({ kind: "edits", key: "dog", word: puppy }) });
    expect((await api("PUT", "/api/family/progress", { code: childCode, body: answer("zorblax", 0) })).status).toBe(400);
    expect((await api("PUT", "/api/family/progress", { code: childCode, body: answer("puppy", 0) })).status).toBe(204);
    expect(await progress()).toEqual({ puppy: 0 });
  });

  it("the Play Code records progress per Word, which both codes read", async () => {
    const { api, childCode, progress } = await setup();
    expect(await progress()).toEqual({});
    expect((await api("PUT", "/api/family/progress", { code: childCode, body: answer("Pencil Case", 0) })).status).toBe(204);
    await api("PUT", "/api/family/progress", { code: childCode, body: answer("cat", 0) });
    await api("PUT", "/api/family/progress", { code: childCode, body: answer("cat", 1) });
    expect(await progress()).toEqual({ "pencil case": 0, cat: 1 });
    expect(await progress(childCode)).toEqual({ "pencil case": 0, cat: 1 });
  });

  it("keeps progress on a Word outside every Word List, since Mistakes are recorded on the Word", async () => {
    const { api, childCode, progress } = await setup();
    await api("PUT", "/api/family/progress", { code: childCode, body: answer("Dog", 0) });
    expect(await progress()).toEqual({ dog: 0 });
  });

  it("takes progress from the Parent Code too, for a Child playing on a Parent Device; no code can't write", async () => {
    const { api, parentCode, progress } = await setup();
    expect((await api("PUT", "/api/family/progress", { body: answer("cat", 0) })).status).toBe(401);
    expect(await progress()).toEqual({});
    const childId = await firstChildId(api, parentCode);
    expect((await api("PUT", "/api/family/progress", { code: parentCode, body: JSON.stringify({ childId, word: "cat", correctStreak: 0 }) })).status).toBe(204);
    expect(await progress()).toEqual({ cat: 0 });
  });

  it.each([
    ["a blank Word", answer(" ", 0)],
    ["an over-long Word", answer("x".repeat(61), 0)],
    ["a negative count", answer("cat", -1)],
    ["a count above 2", answer("cat", 3)],
    ["a count that is not a whole number", answer("cat", 0.5)],
  ])("rejects progress with %s", async (_, body) => {
    const { api, childCode } = await setup();
    expect((await api("PUT", "/api/family/progress", { code: childCode, body })).status).toBe(400);
  });
});

describe("Mock Test Result API", () => {
  const result = (listId: string, score: number, total: number, wrong: string[]) => JSON.stringify({ listId, score, total, wrong });

  async function setup() {
    const api = callApi(memoryKV());
    const codes = await createFamily(api);
    const created = await api("POST", "/api/family/lists", { code: codes.parentCode, body: JSON.stringify({ name: "T", testDate: null, words: ["cat", "dog", "sun"] }) });
    const listId = ((await created.json()) as { list: { id: string } }).list.id;
    const mockTests = async (code = codes.parentCode) =>
      (await readFamily(api, code)).children[0].mockTests;
    return { api, listId, ...codes, mockTests };
  }

  it("the Play Code saves the latest result per Word List, which both codes read", async () => {
    const { api, childCode, listId, mockTests } = await setup();
    expect(await mockTests()).toEqual({});
    expect((await api("PUT", "/api/family/mock-test", { code: childCode, body: result(listId, 1, 3, ["Cat", "dog"]) })).status).toBe(204);
    expect(await mockTests()).toEqual({ [listId]: { score: 1, total: 3, wrong: ["cat", "dog"], date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) } });

    await api("PUT", "/api/family/mock-test", { code: childCode, body: result(listId, 3, 3, []) });
    expect(await mockTests(childCode)).toEqual({ [listId]: expect.objectContaining({ score: 3, total: 3, wrong: [] }) });
  });

  it("keeps every result as the Word List's history, oldest first, which only the Parent Code reads", async () => {
    const { api, childCode, parentCode, listId } = await setup();
    const read = async (code: string) => (await readFamily(api, code)).children[0];
    expect((await read(parentCode)).mockTestHistory).toEqual({});
    await api("PUT", "/api/family/mock-test", { code: childCode, body: result(listId, 1, 3, ["cat", "dog"]) });
    await api("PUT", "/api/family/mock-test", { code: childCode, body: result(listId, 3, 3, []) });

    const history = (await read(parentCode)).mockTestHistory as Record<string, { score: number }[]>;
    expect(history[listId].map((r) => r.score)).toEqual([1, 3]);
    expect(history[listId][0]).toEqual({ score: 1, total: 3, wrong: ["cat", "dog"], date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) });
    expect(await read(childCode)).not.toHaveProperty("mockTestHistory");
  });

  it("keeps only the newest 20 results of a Word List", async () => {
    const { api, childCode, parentCode, listId } = await setup();
    for (let wrong = 0; wrong <= 3; wrong++) {
      for (let i = 0; i < 6; i++) {
        await api("PUT", "/api/family/mock-test", { code: childCode, body: result(listId, 3 - wrong, 3, ["cat", "dog", "sun"].slice(0, wrong)) });
      }
    }
    const mockTestHistory = (await readFamily(api, parentCode)).children[0].mockTestHistory as Record<string, { score: number }[]>;
    // 24 saved: the 4 oldest (score 3) dropped.
    expect(mockTestHistory[listId].map((r) => r.score)).toEqual([3, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]);
  });

  it("a result saved before history began reads as the latest and starts the history", async () => {
    const kv = memoryKV();
    const api = callApi(kv);
    const { parentCode, childCode } = await createFamily(api);
    const created = await api("POST", "/api/family/lists", { code: parentCode, body: JSON.stringify({ name: "T", testDate: null, words: ["cat", "dog"] }) });
    const listId = ((await created.json()) as { list: { id: string } }).list.id;
    const read = async (code: string) => (await readFamily(api, code)).children[0];
    const familyId = parentCode.replace(/-/g, "").slice(0, 8);
    const old = { score: 1, total: 2, date: "2026-10-01T10:00:00.000Z", wrong: ["cat"] };
    await kv.put(`family:${familyId}:child:${(await read(childCode)).child.id}:mocktest:${listId}`, JSON.stringify(old));

    expect((await read(childCode)).mockTests).toEqual({ [listId]: old });
    await api("PUT", "/api/family/mock-test", { code: childCode, body: result(listId, 2, 2, []) });
    expect((await read(parentCode)).mockTestHistory![listId].map((r) => r.score)).toEqual([1, 2]);
  });

  it("deleting a Word List leaves nothing of it behind, Mock Test history included", async () => {
    // A read only looks up existing lists, so check the store itself for orphans.
    const kv = memoryKV();
    const keys = new Set<string>();
    const watched = { ...kv, put: async (k: string, v: string) => { keys.add(k); await kv.put(k, v); }, delete: async (k: string) => { keys.delete(k); await kv.delete(k); } };
    const api = callApi(watched);
    const { parentCode, childCode } = await createFamily(api);
    const created = await api("POST", "/api/family/lists", { code: parentCode, body: JSON.stringify({ name: "T", testDate: null, words: ["cat", "dog"] }) });
    const listId = ((await created.json()) as { list: { id: string } }).list.id;
    await api("PUT", "/api/family/mock-test", { code: childCode, body: result(listId, 2, 2, []) });
    expect([...keys].filter((k) => k.includes(listId)).length).toBeGreaterThan(1);

    await api("DELETE", `/api/family/lists/${listId}`, { code: parentCode });
    expect([...keys].filter((k) => k.includes(listId))).toEqual([]);
  });

  it("takes a result from either code, but not from no code", async () => {
    const { api, parentCode, listId, mockTests } = await setup();
    expect((await api("PUT", "/api/family/mock-test", { body: result(listId, 3, 3, []) })).status).toBe(401);
    expect(await mockTests()).toEqual({});
    const childId = await firstChildId(api, parentCode);
    expect((await api("PUT", "/api/family/mock-test", { code: parentCode, body: JSON.stringify({ childId, ...JSON.parse(result(listId, 3, 3, [])) }) })).status).toBe(204);
    expect(Object.keys(await mockTests())).toEqual([listId]);
  });

  it("saves a result taken before the Parent edited the Word List: a total that is no longer its Word count, a wrong Word removed since", async () => {
    const { api, parentCode, childCode, listId, mockTests } = await setup();
    await api("PUT", `/api/family/lists/${listId}`, { code: parentCode, body: JSON.stringify({ name: "T", testDate: null, words: ["cat", "dog"] }) });
    expect((await api("PUT", "/api/family/mock-test", { code: childCode, body: result(listId, 2, 3, ["sun"]) })).status).toBe(204);
    expect(await mockTests()).toEqual({ [listId]: expect.objectContaining({ score: 2, total: 3, wrong: ["sun"] }) });
  });

  it("rejects a result for a Word List the Family doesn't have", async () => {
    const { api, childCode } = await setup();
    expect((await api("PUT", "/api/family/mock-test", { code: childCode, body: result("zzzzzzzz", 3, 3, []) })).status).toBe(404);
  });

  it.each([
    ["a score above the total", [4, 3, []]],
    ["a negative score", [-1, 3, ["cat", "dog", "sun", "x"]]],
    ["a total of 0", [0, 0, []]],
    ["a total over 100", [101, 101, []]],
    ["a fractional score", [1.5, 3, ["cat"]]],
    ["wrong Words that don't add up to the total", [1, 3, ["cat"]]],
    ["a blank wrong Word", [2, 3, [" "]]],
    ["wrong Words that aren't a list", [2, 3, "cat"]],
  ] as const)("rejects a result with %s", async (_, [score, total, wrong]) => {
    const { api, childCode, listId } = await setup();
    expect((await api("PUT", "/api/family/mock-test", { code: childCode, body: JSON.stringify({ listId, score, total, wrong }) })).status).toBe(400);
  });
});

describe("Daily Activity API", () => {
  const tally = { levels: { easy: { answers: 5, correct: 4 }, hard: { answers: 2, correct: 0 } }, rounds: { match: 1, memory: 2 }, mistakes: { dog: 2, "ice cream": 1 } };
  const save = (api: ReturnType<typeof callApi>, code: string, body: unknown) =>
    api("PUT", "/api/family/activity", { code, body: JSON.stringify(body) });
  const read = async (api: ReturnType<typeof callApi>, code: string) => (await readFamily(api, code)).children[0];

  it("the Play Code saves a day's tally, which only the Parent Code reads", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);
    expect((await read(api, parentCode)).activity).toEqual({});
    expect((await save(api, childCode, { date: "2026-11-08", ...tally })).status).toBe(204);

    expect((await read(api, parentCode)).activity).toEqual({ "2026-11-08": tally });
    expect(await read(api, childCode)).not.toHaveProperty("activity");
  });

  it("a day's tally is its whole totals: sending it again replaces it rather than adding", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);
    await save(api, childCode, { date: "2026-11-08", ...tally });
    await save(api, childCode, { date: "2026-11-08", ...tally });
    const later = { levels: { easy: { answers: 6, correct: 5 } }, rounds: { match: 2 }, mistakes: { dog: 3 } };
    await save(api, childCode, { date: "2026-11-08", ...later });
    await save(api, childCode, { date: "2026-11-09", ...tally });
    expect((await read(api, parentCode)).activity).toEqual({ "2026-11-08": later, "2026-11-09": tally });
  });

  it("each device sends its own whole tally for a Child's day, and the Parent reads the devices' sum", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);
    const childId = await firstChildId(api, parentCode);
    const parentDevice = { levels: { easy: { answers: 1, correct: 1 }, medium: { answers: 3, correct: 2 } }, rounds: { match: 2, spelling: 1 }, mistakes: { dog: 1, cat: 4 } };
    await save(api, childCode, { deviceId: "play-1", date: "2026-11-08", ...tally });
    await save(api, parentCode, { deviceId: "parent-1", childId, date: "2026-11-08", ...parentDevice });
    // A resend from either device replaces that device's tally.
    await save(api, childCode, { deviceId: "play-1", date: "2026-11-08", ...tally });
    await save(api, parentCode, { deviceId: "parent-1", childId, date: "2026-11-08", ...parentDevice });
    expect((await read(api, parentCode)).activity).toEqual({
      "2026-11-08": {
        levels: { easy: { answers: 6, correct: 5 }, medium: { answers: 3, correct: 2 }, hard: { answers: 2, correct: 0 } },
        rounds: { match: 3, memory: 2, spelling: 1 },
        mistakes: { dog: 3, "ice cream": 1, cat: 4 },
      },
    });
  });

  describe("the running total of correct answers that earns Stickers", () => {
    it("each device sends its own total, which both codes read per device, so the devices add up", async () => {
      const api = callApi(memoryKV());
      const { parentCode, childCode } = await createFamily(api);
      const childId = await firstChildId(api, parentCode);
      expect((await read(api, childCode)).correctTotals).toEqual({});
      await save(api, childCode, { deviceId: "play-1", date: "2026-11-08", ...tally, correctTotal: 30 });
      await save(api, parentCode, { deviceId: "parent-1", childId, date: "2026-11-08", ...tally, correctTotal: 20 });
      await save(api, childCode, { deviceId: "play-1", date: "2026-11-09", ...tally, correctTotal: 31 });
      // A write from before Stickers sends no total and leaves the device's as it was.
      await save(api, childCode, { deviceId: "play-1", date: "2026-11-09", ...tally });

      expect((await read(api, childCode)).correctTotals).toEqual({ "play-1": 31, "parent-1": 20 });
      expect((await read(api, parentCode)).correctTotals).toEqual({ "play-1": 31, "parent-1": 20 });
    });

    it("never goes down, and outlives the 90 days of Daily Activity", async () => {
      const api = callApi(memoryKV());
      const { childCode } = await createFamily(api);
      const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
      await save(api, childCode, { deviceId: "play-1", date: day(0), levels: {}, rounds: {}, mistakes: {}, correctTotal: 50 });
      for (let n = 1; n <= 91; n++) await save(api, childCode, { deviceId: "play-2", date: day(n), levels: {}, rounds: {}, mistakes: {} });
      await save(api, childCode, { deviceId: "play-1", date: day(0), levels: {}, rounds: {}, mistakes: {}, correctTotal: 10 });
      expect((await read(api, childCode)).correctTotals).toEqual({ "play-1": 50 });
    });

    it("keeps the totals of at most 50 devices per Child", async () => {
      const api = callApi(memoryKV());
      const { childCode } = await createFamily(api);
      const send = (deviceId: string, correctTotal: number) => save(api, childCode, { deviceId, date: "2026-11-08", levels: {}, rounds: {}, mistakes: {}, correctTotal });
      for (let i = 0; i < 50; i++) expect((await send(`play-${i}`, 1)).status).toBe(204);
      expect((await send("play-50", 1)).status).toBe(413);
      // A device already kept still raises its own.
      expect((await send("play-0", 2)).status).toBe(204);
      expect((await read(api, childCode)).correctTotals).toMatchObject({ "play-0": 2 });
    });

    it.each([["a negative total", -1], ["a fractional total", 1.5], ["a total that isn't a number", "7"]])("rejects %s", async (_, correctTotal) => {
      const api = callApi(memoryKV());
      const { childCode } = await createFamily(api);
      expect((await save(api, childCode, { deviceId: "play-1", date: "2026-11-08", ...tally, correctTotal })).status).toBe(400);
    });
  });

  it("a day kept before devices were told apart reads as one device's tally, and adds to a new device's", async () => {
    const kv = memoryKV();
    const api = callApi(kv);
    const { parentCode, childCode } = await createFamily(api);
    await save(api, childCode, { date: "2026-11-09", ...tally });
    const activityKey = kv.keys().find((k) => k.endsWith(":activity"))!;
    await kv.put(activityKey, JSON.stringify({ "2026-11-08": tally }));
    expect((await read(api, parentCode)).activity).toEqual({ "2026-11-08": tally });

    await save(api, childCode, { deviceId: "play-1", date: "2026-11-08", levels: {}, rounds: { match: 1 }, mistakes: {} });
    expect((await read(api, parentCode)).activity).toEqual({ "2026-11-08": { ...tally, rounds: { match: 2, memory: 2 } } });
  });

  it.each([["an empty device id", ""], ["a device id too long", "a".repeat(41)], ["a device id with unsafe characters", "a:b/c"], ["a device id that isn't a string", 7]])(
    "rejects a tally with %s", async (_, deviceId) => {
      const api = callApi(memoryKV());
      const { childCode } = await createFamily(api);
      expect((await save(api, childCode, { deviceId, date: "2026-11-08", ...tally })).status).toBe(400);
    });

  describe("its Math part", () => {
    const math = { topics: { "add-subtract-10": { answers: 10, correct: 8 } }, rounds: { "add-subtract-10": 1, "clock-lesson": 2 } };
    const day = (m: unknown) => ({ date: "2026-11-08", levels: {}, rounds: {}, mistakes: {}, math: m });

    it("counts answers per Topic and rounds per Topic and Clock Lesson, summed over the devices", async () => {
      const api = callApi(memoryKV());
      const { parentCode, childCode } = await createFamily(api);
      const childId = await firstChildId(api, parentCode);
      await save(api, childCode, { deviceId: "play-1", ...day(math) });
      await save(api, parentCode, { deviceId: "parent-1", childId, ...day({ topics: { "add-subtract-10": { answers: 3, correct: 3 } }, rounds: { "add-subtract-10": 1 } }) });
      // A device on an older app sends no Math part.
      await save(api, childCode, { deviceId: "play-2", date: "2026-11-08", ...tally });
      expect((await read(api, parentCode)).activity).toEqual({
        "2026-11-08": { ...tally, math: { topics: { "add-subtract-10": { answers: 13, correct: 11 } }, rounds: { "add-subtract-10": 2, "clock-lesson": 2 } } },
      });
    });

    it("a day with no Math reads without a Math part", async () => {
      const api = callApi(memoryKV());
      const { parentCode, childCode } = await createFamily(api);
      await save(api, childCode, { date: "2026-11-08", ...tally });
      expect((await read(api, parentCode)).activity).toEqual({ "2026-11-08": tally });
    });

    it.each([
      ["an unknown Topic's answers", { topics: { chess: { answers: 1, correct: 1 } }, rounds: {} }, "math.topics"],
      ["an unknown Topic's rounds", { topics: {}, rounds: { chess: 1 } }, "math.rounds"],
      ["a Clock Lesson's answers", { topics: { "clock-lesson": { answers: 1, correct: 1 } }, rounds: {} }, "math.topics"],
      ["more correct answers than answers", { topics: { "add-subtract-10": { answers: 1, correct: 2 } }, rounds: {} }, "math.topics"],
      ["a negative round count", { topics: {}, rounds: { "add-subtract-10": -1 } }, "math.rounds"],
      ["a count past the bound", { topics: { "add-subtract-10": { answers: 100_001, correct: 0 } }, rounds: {} }, "math.topics"],
      ["a Math part that isn't an object", [], "math"],
      ["Topics that aren't an object", { topics: [], rounds: {} }, "math.topics"],
    ])("rejects %s, naming the field", async (_, m, field) => {
      const api = callApi(memoryKV());
      const { childCode } = await createFamily(api);
      const res = await save(api, childCode, day(m));
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: string }).error).toMatch(new RegExp(`^${field.replace(".", "\\.")}\\b`));
    });
  });

  it("keeps only the newest 90 days", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);
    const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);
    // Sent newest first, so the cap goes by date rather than by arrival.
    for (let n = 91; n >= 0; n--) await save(api, childCode, { date: day(n), levels: {}, rounds: { letters: n + 1 }, mistakes: {} });
    const days = Object.keys((await read(api, parentCode)).activity as object).sort();
    expect(days).toHaveLength(90);
    expect(days[0]).toBe(day(2));
    expect(days[89]).toBe(day(91));
  });

  it("refuses a day more than 2 days ahead of the server's clock, but takes tomorrow from a device in another timezone", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);
    const daysAhead = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    expect((await save(api, childCode, { date: daysAhead(1), ...tally })).status).toBe(204);
    // A device whose clock is years off would otherwise leave a day that sorts newest forever.
    expect((await save(api, childCode, { date: daysAhead(3), ...tally })).status).toBe(400);
    expect((await save(api, childCode, { date: "2099-01-01", ...tally })).status).toBe(400);
    expect(Object.keys((await read(api, parentCode)).activity as object)).toEqual([daysAhead(1)]);
  });

  it("takes Daily Activity from either code, but not from no code", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    expect((await api("PUT", "/api/family/activity", { body: JSON.stringify({ date: "2026-11-08", ...tally }) })).status).toBe(401);
    expect((await save(api, parentCode, { childId: await firstChildId(api, parentCode), date: "2026-11-08", ...tally })).status).toBe(204);
    expect(Object.keys((await read(api, parentCode)).activity as object)).toEqual(["2026-11-08"]);
  });

  it.each([
    ["no date", { ...tally }],
    ["a malformed date", { date: "8.11.2026", ...tally }],
    ["a date that doesn't exist", { date: "2026-02-30", ...tally }],
    ["an unknown level", { date: "2026-11-08", levels: { impossible: { answers: 1, correct: 1 } }, rounds: {} }],
    ["an unknown game", { date: "2026-11-08", levels: {}, rounds: { chess: 1 } }],
    ["a negative count", { date: "2026-11-08", levels: {}, rounds: { match: -1 } }],
    ["a fractional count", { date: "2026-11-08", levels: { easy: { answers: 1.5, correct: 1 } }, rounds: {} }],
    ["more correct answers than answers", { date: "2026-11-08", levels: { easy: { answers: 1, correct: 2 } }, rounds: {} }],
    ["levels that aren't an object", { date: "2026-11-08", levels: [], rounds: {} }],
    ["Mistakes that aren't an object", { date: "2026-11-08", levels: {}, rounds: {}, mistakes: ["dog"] }],
    ["a Mistake on no Word", { date: "2026-11-08", levels: {}, rounds: {}, mistakes: { " ": 1 } }],
    ["a Mistake on a Word too long", { date: "2026-11-08", levels: {}, rounds: {}, mistakes: { ["a".repeat(61)]: 1 } }],
    ["a negative Mistake count", { date: "2026-11-08", levels: {}, rounds: {}, mistakes: { dog: -1 } }],
    ["Mistakes on more than 40 Words", { date: "2026-11-08", levels: {}, rounds: {}, mistakes: Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`w${i}`, 1])) }],
  ])("rejects a tally with %s", async (_, body) => {
    const api = callApi(memoryKV());
    const { childCode } = await createFamily(api);
    expect((await save(api, childCode, body)).status).toBe(400);
  });

  it("the largest tally a Play Device sends fits the request size limit", async () => {
    const api = callApi(memoryKV());
    const { childCode } = await createFamily(api);
    const most = 100_000;
    const body = {
      kind: "activity",
      date: "2026-11-08",
      correctTotal: 10_000_000,
      levels: Object.fromEntries(["easy", "medium", "hard", "expert"].map((l) => [l, { answers: most, correct: most }])),
      rounds: Object.fromEntries(["letters", "vocabulary", "reading", "memory", "match", "spelling", "mockTest"].map((g) => [g, most])),
      // 40 Words of the longest English a Word can have.
      mistakes: Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`${i}`.padStart(60, "a"), most])),
      // Every Topic of every Grade, and the Clock Lesson.
      math: {
        topics: Object.fromEntries(TOPIC_IDS.map((id) => [id, { answers: most, correct: most }])),
        rounds: Object.fromEntries(MATH_ROUND_IDS.map((id) => [id, most])),
      },
    };
    expect((await save(api, childCode, body)).status).toBe(204);
  });
});

describe("Family size limits", () => {
  // Every Family read touches each list, Word and progress item, so KV's per-request operation limit caps them.
  const word = (english: string) => ({ english, hebrew: "מילה", emoji: "", category: "Custom" });
  /** The `i`th of many distinct English Words, in letters only: "wa", "wb", … */
  const nth = (i: number) => `w${i.toString(26).replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 26)))}`;

  it("refuses a Word List past 100", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    const create = (name: string) => api("POST", "/api/family/lists", { code: parentCode, body: JSON.stringify({ name, testDate: null, words: ["cat", "dog"] }) });
    for (let i = 0; i < 100; i++) expect((await create(`L${i}`)).status).toBe(201);
    expect((await create("One too many")).status).toBe(413);
  });

  it("refuses a Word Bank entry past 300, but still saves and deletes existing ones", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    const put = (key: string, w: object | null) => api("PUT", "/api/family/words", { code: parentCode, body: JSON.stringify({ kind: "added", key, word: w }) });
    for (let i = 0; i < 300; i++) expect((await put(nth(i), word(nth(i)))).status).toBe(200);
    expect((await put("one more", word("one more"))).status).toBe(413);
    expect((await put(nth(0), { ...word(nth(0)), hebrew: "אחרת" })).status).toBe(200);
    expect((await put(nth(0), null)).status).toBe(200);
  });

  it("refuses progress on a new Word past 400, but still updates Words that have some", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);
    for (let i = 0; i < 300; i++) {
      await api("PUT", "/api/family/words", { code: parentCode, body: JSON.stringify({ kind: "added", key: nth(i), word: word(nth(i)) }) });
    }
    const answer = (w: string) => api("PUT", "/api/family/progress", { code: childCode, body: JSON.stringify({ word: w, correctStreak: 0 }) });
    for (let i = 0; i < 300; i++) await answer(nth(i));
    const builtIn = vocabularyWords.map((w) => w.english);
    for (const english of builtIn.slice(0, 100)) expect((await answer(english)).status).toBe(204);
    expect((await answer(builtIn[100])).status).toBe(413);
    expect((await answer(nth(0))).status).toBe(204);
  });
});

describe("Code reset API", () => {
  it("rejects the old codes after a reset, and the new codes work in their roles", async () => {
    const api = callApi(memoryKV());
    const old = await createFamily(api);
    const res = await api("POST", "/api/family/codes", { code: old.parentCode });
    expect(res.status).toBe(200);
    const fresh = (await res.json()) as { parentCode: string; childCode: string; family: unknown };
    expect(fresh.family).toMatchObject({ role: "parent", children: [{ child: { nickname: "Jane" } }] });

    expect((await api("GET", "/api/family", { code: old.parentCode })).status).toBe(401);
    expect((await api("GET", "/api/family", { code: old.childCode })).status).toBe(401);
    expect(await (await api("GET", "/api/family", { code: fresh.parentCode })).json()).toMatchObject({ role: "parent" });
    expect(await (await api("GET", "/api/family", { code: fresh.childCode })).json()).toMatchObject({ role: "child" });
  });

  it("refuses a reset with the Play Code and keeps the codes", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);
    expect((await api("POST", "/api/family/codes", { code: childCode })).status).toBe(403);
    expect((await api("GET", "/api/family", { code: parentCode })).status).toBe(200);
    expect((await api("GET", "/api/family", { code: childCode })).status).toBe(200);
  });
});
