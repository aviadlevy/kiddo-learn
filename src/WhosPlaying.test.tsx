import { describe, it, expect, afterEach } from "vitest";
import { act, cleanup, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { callApi, fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { afterDelay, createFamily, openDevice, reopenApp } from "./test/familyApp";
import { textOf, withEmoji } from "./test/textOf";

type Read = { children: { child: { id: string; nickname: string }; progress: Record<string, number>; activity: Record<string, unknown> }[]; lists: { id: string; name: string }[] };

/** The Family as a Parent reads it from the server. */
const readFamily = async (kv: KV, parentCode: string) => (await (await callApi(kv)("GET", "/api/family", { code: parentCode })).json()) as Read;

/** Adds a Child through the API, as a Parent Device would; returns their id. */
async function addChild(kv: KV, parentCode: string, nickname: string, emoji: string) {
  const res = await callApi(kv)("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname, emoji }) });
  expect(res.status).toBe(201);
  const { children } = (await res.json()) as Read;
  return children[children.length - 1].child.id;
}

/** A Family of Jane (🧒) and John (🦊); returns its codes and John's id. */
async function twoChildren(kv: KV) {
  const codes = await createFamily(kv);
  const johnId = await addChild(kv, codes.parentCode, "John", "🦊");
  return { ...codes, johnId };
}

const picker = () => screen.getByRole("dialog", { name: "מי משחק/ת?" });
const playingButton = () => screen.getByRole("button", { name: /^משחק\/ת עכשיו/ });

/** Opens a Play Device joined with `code`, answering "who's playing?" with `nickname`. */
async function joinAs(kv: KV, code: string, nickname: string, route = "/") {
  openDevice(kv, `/join#${code}`);
  fireEvent.click(within(await screen.findByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: new RegExp(nickname) }));
  await screen.findByText(new RegExp(`שלום ${nickname}`));
  if (route !== "/") reopenApp(kv, route);
}

/** Creates a Word List through the API and returns its id. */
async function createList(kv: KV, parentCode: string, name: string, words: string[]) {
  const res = await callApi(kv)("POST", "/api/family/lists", { code: parentCode, body: JSON.stringify({ name, testDate: null, words }) });
  expect(res.ok).toBe(true);
  const { family } = (await res.json()) as { family: Read };
  return family.lists.find((l) => l.name === name)!.id;
}

async function setActiveList(kv: KV, parentCode: string, childId: string, listId: string | null) {
  const res = await callApi(kv)("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId, locked: false }) });
  expect(res.ok).toBe(true);
}

const activeListBanner = () => textOf(screen.getByRole("status", { name: "רשימה פעילה" }));
const pickedList = () => textOf(within(screen.getByRole("group", { name: "בחירת רשימה" })).getAllByRole("button").find((b) => b.getAttribute("aria-pressed") === "true"));
const trickyButton = () => screen.queryByRole("button", { name: /^🔁 מילים מאתגרות/ });

/** In Match, pairs an English Word with a wrong Hebrew one. */
async function wrongPair(english: string, hebrew: string) {
  fireEvent.click(await screen.findByRole("button", { name: english }));
  // The game ignores taps for a moment after a wrong pairing, while it shows it.
  afterDelay(800, () => fireEvent.click(screen.getByRole("button", { name: hebrew })));
}

/** Switches the Playing Child through the nav bar's picker. */
async function switchTo(nickname: string) {
  // The button is disabled until a read lists more than one Child.
  await waitFor(() => expect((playingButton() as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(playingButton());
  fireEvent.click(within(picker()).getByRole("button", { name: new RegExp(nickname) }));
  await waitFor(() => expect(textOf(playingButton())).toContain(nickname));
  expect(screen.queryByRole("dialog")).toBeNull();
}

describe("Who's playing", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("a newly joined Play Device with several Children asks who's playing, then opens as them next time", async () => {
    const kv = memoryKV();
    const { childCode } = await twoChildren(kv);
    openDevice(kv, `/join#${childCode}`);

    const asked = await screen.findByRole("dialog", { name: "מי משחק/ת?" });
    expect(within(asked).getAllByRole("button").map(textOf)).toEqual(["🧒 Jane", "🦊 John"]);
    fireEvent.click(within(asked).getByRole("button", { name: /John/ }));

    expect(await screen.findByText(withEmoji(/שלום John 🦊!/))).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    reopenApp(kv, "/english");
    expect(await screen.findByText(withEmoji(/שלום John 🦊!/))).toBeTruthy();
    expect(textOf(playingButton())).toContain("🦊 John");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("switching through the nav bar switches the Tricky Words, the Active List and the Child's own list pick", async () => {
    const kv = memoryKV();
    const { parentCode, childCode, johnId } = await twoChildren(kv);
    const janeId = (await readFamily(kv, parentCode)).children[0].child.id;
    const animals = await createList(kv, parentCode, "Animals", ["dog", "cat"]);
    const sky = await createList(kv, parentCode, "Sky", ["sun", "moon"]);
    await setActiveList(kv, parentCode, janeId, animals);
    await setActiveList(kv, parentCode, johnId, sky);
    // Jane has a Mistake on Dog.
    await callApi(kv)("PUT", "/api/family/progress", { code: childCode, body: JSON.stringify({ childId: janeId, word: "dog", correctStreak: 0 }) });

    await joinAs(kv, childCode, "Jane", "/english");
    expect(activeListBanner()).toContain("Animals");
    expect(textOf(trickyButton())).toBe("🔁 מילים מאתגרות (1)");

    await switchTo("John");
    expect(activeListBanner()).toContain("Sky");
    expect(trickyButton()).toBeNull();
    // John picks his own list on this device.
    fireEvent.click(within(screen.getByRole("group", { name: "בחירת רשימה" })).getByRole("button", { name: "Animals" }));
    expect(pickedList()).toBe("Animals");

    await switchTo("Jane");
    expect(pickedList()).toBe("Animals");
    fireEvent.click(within(screen.getByRole("group", { name: "בחירת רשימה" })).getByRole("button", { name: "Sky" }));
    await switchTo("John");
    expect(pickedList()).toBe("Animals");
    reopenApp(kv, "/english");
    expect(await screen.findByText(/שלום John/)).toBeTruthy();
    expect(pickedList()).toBe("Animals");
    await switchTo("Jane");
    expect(pickedList()).toBe("Sky");
  });

  it("with one Child the nav bar shows them but opens no picker", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    openDevice(kv, `/join#${childCode}`);
    expect(await screen.findByText(withEmoji(/שלום Jane 🧒!/))).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(playingButton());
    expect(textOf(playingButton())).toContain("🧒 Jane");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("answers given offline stay with the Child who gave them across a switch, and Daily Activity is tallied per Child", async () => {
    const kv = memoryKV();
    const { parentCode, childCode, johnId } = await twoChildren(kv);
    const janeId = (await readFamily(kv, parentCode)).children[0].child.id;
    const animals = await createList(kv, parentCode, "Animals", ["dog", "cat", "sun"]);
    await setActiveList(kv, parentCode, janeId, animals);
    await setActiveList(kv, parentCode, johnId, animals);
    await joinAs(kv, childCode, "Jane", "/english");

    // The phone loses its internet.
    let online = false;
    const server = fakeFetch(kv);
    const flaky: typeof fetch = (input, init) => (online ? server(input, init) : Promise.reject(new TypeError("Failed to fetch")));
    reopenApp(flaky, "/match");
    await screen.findByRole("status", { name: "אין חיבור" });
    await wrongPair("Dog", "חתול");
    await switchTo("John");
    await wrongPair("Cat", "שמש");

    online = true;
    act(() => { window.dispatchEvent(new Event("online")); });
    await waitFor(async () => {
      const [jane, john] = (await readFamily(kv, parentCode)).children;      expect(jane.progress).toEqual({ dog: 0 });
      expect(john.progress).toEqual({ cat: 0 });
      expect(Object.values(jane.activity)).toEqual([expect.objectContaining({ mistakes: { dog: 1 } })]);
      expect(Object.values(john.activity)).toEqual([expect.objectContaining({ mistakes: { cat: 1 } })]);
    });
  });

  it("removing the Playing Child sends the Play Device to the picker on its next read, or to the only Child left", async () => {
    const kv = memoryKV();
    const { parentCode, childCode, johnId } = await twoChildren(kv);
    const mayaId = await addChild(kv, parentCode, "Maya", "🐼");
    await joinAs(kv, childCode, "John");

    await callApi(kv)("DELETE", `/api/family/children/${johnId}`, { code: parentCode });
    reopenApp(kv, "/english");
    const asked = await screen.findByRole("dialog", { name: "מי משחק/ת?" });
    expect(within(asked).getAllByRole("button").map(textOf)).toEqual(["🧒 Jane", "🐼 Maya"]);
    fireEvent.click(within(asked).getByRole("button", { name: /Maya/ }));
    expect(await screen.findByText(withEmoji(/שלום Maya 🐼!/))).toBeTruthy();

    await callApi(kv)("DELETE", `/api/family/children/${mayaId}`, { code: parentCode });
    reopenApp(kv, "/english");
    expect(await screen.findByText(withEmoji(/שלום Jane 🧒!/))).toBeTruthy();
    expect(textOf(playingButton())).toContain("🧒 Jane");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
