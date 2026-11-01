import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen, fireEvent, within, act } from "@testing-library/react";
import App from "./App";
import { createDeviceTransport } from "./family/transport";
import { fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";

/** One phone: its own device storage, talking to the shared fake server. */
function openDevice(kv: KV, route: string) {
  localStorage.clear();
  reopenApp(kv, route);
}

/** Reopens the app on the same phone, keeping its device storage. */
function reopenApp(kv: KV, route: string) {
  cleanup();
  window.history.pushState({}, "", route);
  render(<App transport={createDeviceTransport(fakeFetch(kv))} />);
}

const shownCode = (name: string) => within(screen.getByRole("figure", { name })).getByTestId("code").textContent!;
const listsSection = () => screen.getByRole("region", { name: "Word Lists" });
const listRow = (name: string) => within(listsSection()).getByRole("group", { name });

/** A Family whose Active List is "Test" with `words`; returns its codes. */
async function familyWithList(kv: KV, words: string[]) {
  openDevice(kv, "/settings");
  fireEvent.change(screen.getByLabelText("כינוי הילד/ה"), { target: { value: "Noa" } });
  fireEvent.click(screen.getByRole("button", { name: "צרו משפחה" }));
  await screen.findByRole("figure", { name: "Child Code" });
  const codes = { parentCode: shownCode("Parent Code"), childCode: shownCode("Child Code") };
  fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
  fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Test" } });
  for (const word of words) {
    fireEvent.change(screen.getByLabelText("חיפוש"), { target: { value: word } });
    fireEvent.click(screen.getByRole("checkbox", { name: word }));
  }
  fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
  fireEvent.click(within(await within(listsSection()).findByRole("group", { name: "Test" })).getByRole("button", { name: "הפעלה" }));
  await within(listRow("Test")).findByText("פעילה");
  return codes;
}

/** Opens a device joined with `code` on `route`. */
async function joinedDevice(kv: KV, code: string, route: string) {
  openDevice(kv, `/join#${code}`);
  await screen.findByText(/שלום Noa/);
  reopenApp(kv, route);
}

const HEBREW: Record<string, string> = { Dog: "כלב", Cat: "חתול", Sun: "שמש" };
const mockTestTile = () => screen.queryByRole("link", { name: /Mock Test/ });
/** A letter tile still waiting to be placed (the answer slots come first and can show the same letter). */
const tile = (letter: string) => screen.getAllByRole("button", { name: letter }).filter((b) => !(b as HTMLButtonElement).disabled).pop()!;
const askedWord = () => Object.keys(HEBREW).find((english) => screen.queryByText(HEBREW[english]))!;

/** Runs a whole Mock Test, spelling the Words in `misspell` backwards; returns the Words in the order asked. */
async function takeMockTest(misspell: string[] = []) {
  fireEvent.click(mockTestTile()!);
  const asked: string[] = [];
  while (!screen.queryByRole("status", { name: "Mock Test Result" })) {
    const english = askedWord();
    asked.push(english);
    const letters = english.toUpperCase().split("");
    for (const letter of misspell.includes(english) ? letters.reverse() : letters) fireEvent.click(tile(letter));
    fireEvent.click(screen.getByRole("button", { name: /הבא|סיום/ }));
  }
  return asked;
}

describe("Mock Test", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("the tile is hidden for All Words and shown for a Word List", async () => {
    const kv = memoryKV();
    openDevice(kv, "/");
    expect(mockTestTile()).toBeNull();

    const { childCode } = await familyWithList(kv, ["Dog", "Cat"]);
    await joinedDevice(kv, childCode, "/");
    expect(mockTestTile()).not.toBeNull();
  });

  it("asks every Word once and gives no help, even at easy", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Dog", "Cat", "Sun"]);
    await joinedDevice(kv, childCode, "/");
    fireEvent.click(mockTestTile()!);
    expect(screen.queryByRole("button", { name: /קל/ })).toBeNull();

    const first = askedWord().toUpperCase();
    fireEvent.click(tile(first[1]));
    // At easy, Spelling takes a wrong letter back off its slot after a moment; the Mock Test leaves it.
    await act(() => new Promise((r) => setTimeout(r, 800)));
    expect(screen.getAllByRole("button", { name: first[1] }).filter((b) => (b as HTMLButtonElement).disabled)).toHaveLength(1);
    cleanup();

    reopenApp(kv, "/");
    expect((await takeMockTest()).sort()).toEqual(["Cat", "Dog", "Sun"]);
  });

  it("scores the test, makes the wrong Words Tricky, and the Parent Device sees the latest result", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(kv, ["Dog", "Cat", "Sun"]);
    await joinedDevice(kv, childCode, "/");
    await takeMockTest(["Dog"]);

    const result = screen.getByRole("status", { name: "Mock Test Result" });
    expect(within(result).getByText("2/3")).toBeTruthy();
    expect(within(result).getByText("Dog")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^🔁 Tricky words/ }).textContent).toBe("🔁 Tricky words (1)");

    await joinedDevice(kv, parentCode, "/settings");
    expect(within(listRow("Test")).getByText(/📊 2\/3/).textContent).toMatch(/Dog/);

    await joinedDevice(kv, childCode, "/");
    await takeMockTest();
    await joinedDevice(kv, parentCode, "/settings");
    expect(within(listRow("Test")).getByText(/📊/).textContent).toMatch(/^📊 3\/3 · \d{4}-\d{2}-\d{2}$/);
  });
});
