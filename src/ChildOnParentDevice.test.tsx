import { describe, it, expect, afterEach, vi } from "vitest";
import { act, cleanup, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { afterDelay, createFamily, joinedDevice, pickList, reopenApp } from "./test/familyApp";
import { textOf, withEmoji } from "./test/textOf";

type Read = { children: { child: { id: string }; progress: Record<string, number>; activity: Record<string, unknown> }[]; lists: { id: string; name: string }[] };

const readFamily = async (kv: KV, parentCode: string) => (await (await callApi(kv)("GET", "/api/family", { code: parentCode })).json()) as Read;

/** A Parent Device of Jane's Family, whose Active List has Dog, Cat and Sun; returns its codes. */
async function parentDevice(kv: KV) {
  const codes = await createFamily(kv);
  const { parentCode } = codes;
  const created = await callApi(kv)("POST", "/api/family/lists", { code: parentCode, body: JSON.stringify({ name: "Animals", testDate: null, words: ["dog", "cat", "sun"] }) });
  const { family } = (await created.json()) as { family: Read };
  const childId = family.children[0].child.id;
  await callApi(kv)("PUT", "/api/family/active", { code: parentCode, body: JSON.stringify({ childId, listId: family.lists[0].id, locked: false }) });
  return codes;
}

const playingButton = () => screen.getByRole("button", { name: /^משחק\/ת עכשיו/ });
const picker = () => screen.getByRole("dialog", { name: "מי משחק/ת?" });
const parentChoice = () => within(picker()).getByRole("button", { name: /הורה/ });

async function playAs(nickname: string) {
  fireEvent.click(playingButton());
  fireEvent.click(within(picker()).getByRole("button", { name: new RegExp(nickname) }));
  await waitFor(() => expect(playingButton().textContent).toContain(nickname));
  // Games deal from the Active List, which the device knows only once a read has come back.
  await waitFor(() => expect(screen.getByRole("status", { name: "רשימה פעילה" }).textContent).toContain("Animals"));
}

/** In Match, pairs an English Word with a wrong Hebrew one. */
async function wrongPair(english: string, hebrew: string) {
  fireEvent.click(await screen.findByRole("button", { name: english }));
  afterDelay(800, () => fireEvent.click(screen.getByRole("button", { name: hebrew })));
}

describe("A Child plays on a Parent Device", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("the Parent picks a Child, who is greeted and whose answers land on their progress", async () => {
    const kv = memoryKV();
    const { parentCode } = await parentDevice(kv);
    reopenApp(kv, "/english");
    expect(await screen.findByText("Kiddo Learn!")).toBeTruthy();
    expect(screen.queryByText(/שלום Jane/)).toBeNull();

    await playAs("Jane");
    expect(await screen.findByText(withEmoji(/שלום Jane 🧒!/))).toBeTruthy();

    reopenApp(kv, "/match");
    await wrongPair("Dog", "חתול");
    await waitFor(async () => {
      const [jane] = (await readFamily(kv, parentCode)).children;
      expect(jane.progress).toEqual({ dog: 0 });
      expect(Object.values(jane.activity)).toEqual([expect.objectContaining({ mistakes: { dog: 1 } })]);
    });
  });

  it("a Child's day counts what they played on both the Parent Device and their Play Device", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await parentDevice(kv);
    reopenApp(kv, "/english");
    await playAs("Jane");
    await screen.findByText(/שלום Jane/);
    reopenApp(kv, "/match");
    await wrongPair("Dog", "חתול");
    await waitFor(async () => expect(Object.values((await readFamily(kv, parentCode)).children[0].activity)).toHaveLength(1));

    await joinedDevice(kv, childCode, "/match");
    await wrongPair("Dog", "חתול");
    reopenApp(kv, "/match");
    await wrongPair("Dog", "חתול");
    await waitFor(async () => {
      const [jane] = (await readFamily(kv, parentCode)).children;
      expect(Object.values(jane.activity)).toEqual([expect.objectContaining({ mistakes: { dog: 3 } })]);
    });
  });

  it("a device that joined before devices were told apart gets one id it keeps, so its resent tally still counts once", async () => {
    const kv = memoryKV();
    const { parentCode } = await parentDevice(kv);
    const { deviceId: _, ...saved } = JSON.parse(localStorage.getItem("family-device")!);
    localStorage.setItem("family-device", JSON.stringify({ ...saved, playingChildId: null }));
    reopenApp(kv, "/english");
    await playAs("Jane");
    await screen.findByText(/שלום Jane/);
    reopenApp(kv, "/match");
    await wrongPair("Dog", "חתול");
    await waitFor(async () => expect(Object.values((await readFamily(kv, parentCode)).children[0].activity)).toHaveLength(1));
    reopenApp(kv, "/match");
    await wrongPair("Dog", "חתול");
    await waitFor(async () => {
      const [jane] = (await readFamily(kv, parentCode)).children;
      expect(jane.progress).toEqual({ dog: 0 });
      expect(Object.values(jane.activity)).toEqual([expect.objectContaining({ mistakes: { dog: 2 } })]);
    });
  });

  it("a tap on Parent doesn't switch back; holding it for 2 seconds does", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    reopenApp(kv, "/english");
    await playAs("Jane");
    fireEvent.click(playingButton());
    expect(parentChoice().getAttribute("aria-label")).toMatch(/החזיקו 2 שניות/);

    // Only the hold's timers: faking animation frames too stalls the page animations of the tests after.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      fireEvent.pointerDown(parentChoice());
      act(() => { vi.advanceTimersByTime(500); });
      fireEvent.pointerUp(parentChoice());
      fireEvent.click(parentChoice());
      act(() => { vi.advanceTimersByTime(3000); });
      expect(picker()).toBeTruthy();
      expect(playingButton().textContent).toContain("Jane");

      fireEvent.pointerDown(parentChoice());
      act(() => { vi.advanceTimersByTime(2000); });
    } finally {
      vi.useRealTimers();
    }
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(playingButton().textContent).toContain("הורה");
    expect(screen.queryByText(/שלום Jane/)).toBeNull();
  });

  it("holding Enter on Parent switches back too, for the keyboard", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    reopenApp(kv, "/english");
    await playAs("Jane");
    fireEvent.click(playingButton());

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      fireEvent.keyDown(parentChoice(), { key: "Enter" });
      act(() => { vi.advanceTimersByTime(1000); });
      fireEvent.keyUp(parentChoice(), { key: "Enter" });
      act(() => { vi.advanceTimersByTime(2000); });
      expect(playingButton().textContent).toContain("Jane");

      fireEvent.keyDown(parentChoice(), { key: " " });
      act(() => { vi.advanceTimersByTime(2000); });
    } finally {
      vi.useRealTimers();
    }
    expect(playingButton().textContent).toContain("הורה");
  });

  it("as the Parent again, answers record nothing", async () => {
    const kv = memoryKV();
    const { parentCode } = await parentDevice(kv);
    reopenApp(kv, "/english");
    await playAs("Jane");
    fireEvent.click(playingButton());
    afterDelay(2000, () => fireEvent.pointerDown(parentChoice()));
    expect(playingButton().textContent).toContain("הורה");

    reopenApp(kv, "/match");
    await wrongPair("Dog", "חתול");
    await new Promise((r) => setTimeout(r, 50));
    const [jane] = (await readFamily(kv, parentCode)).children;
    expect(jane.progress).toEqual({});
    expect(jane.activity).toEqual({});
  });

  it("a Child picks their own Active List while it isn't locked, as on a Play Device; the Parent doesn't", async () => {
    const kv = memoryKV();
    const { parentCode } = await parentDevice(kv);
    await callApi(kv)("POST", "/api/family/lists", { code: parentCode, body: JSON.stringify({ name: "Space", testDate: null, words: ["sun", "moon"] }) });
    reopenApp(kv, "/english");
    expect(await screen.findByText("Kiddo Learn!")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "בחירת רשימה" })).toBeNull();

    await playAs("Jane");
    await pickList("Space");
    await waitFor(() => expect(textOf(screen.getByRole("status", { name: "רשימה פעילה" }))).toBe("📝 מתרגלים: Space (2 מילים)"));
    reopenApp(kv, "/vocabulary");
    expect(screen.getByText("Sun")).toBeTruthy();
    expect(screen.queryByText("Dog")).toBeNull();
  });

  it("when the Playing Child is removed on another device, this one asks who's playing; only the hold returns it to the Parent", async () => {
    const kv = memoryKV();
    const { parentCode } = await parentDevice(kv);
    const added = await callApi(kv)("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname: "John", emoji: "🦊" }) });
    const johnId = ((await added.json()) as Read).children[1].child.id;
    reopenApp(kv, "/settings");
    fireEvent.click(playingButton());
    fireEvent.click(await within(picker()).findByRole("button", { name: /John/ }));
    await waitFor(() => expect(playingButton().textContent).toContain("John"));

    await callApi(kv)("DELETE", `/api/family/children/${johnId}`, { code: parentCode });
    reopenApp(kv, "/settings");
    const asked = await screen.findByRole("dialog", { name: "מי משחק/ת?" });
    expect(within(asked).getAllByRole("button").map(textOf)).toEqual(["🧒 Jane", expect.stringContaining("הורה")]);
    expect(parentChoice().getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("region", { name: "ילדים" })).toBeNull();

    fireEvent.click(parentChoice());
    expect(screen.getByRole("dialog", { name: "מי משחק/ת?" })).toBeTruthy();
    afterDelay(2000, () => fireEvent.pointerDown(parentChoice()));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("region", { name: "ילדים" })).toBeTruthy();
  });

  it("while a Child plays, Settings can't edit Word Lists or Children", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    reopenApp(kv, "/english");
    await playAs("Jane");
    reopenApp(kv, "/settings");
    expect(await screen.findByText(/המכשיר של Jane/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "רשימות מילים" })).toBeNull();
    expect(screen.queryByRole("region", { name: "ילדים" })).toBeNull();
    expect(screen.queryByRole("figure", { name: "קוד הורה" })).toBeNull();
    expect(screen.queryByRole("button", { name: "צאו מהמשפחה" })).toBeNull();
    expect(screen.queryByRole("link", { name: /התקדמות/ })).toBeNull();
  });
});
