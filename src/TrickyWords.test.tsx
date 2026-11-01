import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import App from "./App";
import { createDeviceTransport } from "./family/transport";
import { vocabularyWords } from "./data/learningData";
import { fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";

/** Progress writes the app sent to the fake server, as JSON bodies. */
let progressWrites: unknown[] = [];

function serverFetch(kv: KV): typeof fetch {
  const fetchApi = fakeFetch(kv);
  return (input, init) => {
    if (String(input) === "/api/family/progress") progressWrites.push(JSON.parse(String(init?.body)));
    return fetchApi(input, init);
  };
}

/** One phone: its own device storage, talking to the shared fake server. */
function openDevice(fetchApi: typeof fetch, route = "/settings") {
  cleanup();
  localStorage.clear();
  reopenApp(fetchApi, route);
}

/** Reopens the app on the same phone, keeping its device storage. */
function reopenApp(fetchApi: typeof fetch, route: string) {
  cleanup();
  window.history.pushState({}, "", route);
  render(<App transport={createDeviceTransport(fetchApi)} />);
}

const shownCode = (name: string) => within(screen.getByRole("figure", { name })).getByTestId("code").textContent!;
const listsSection = () => screen.getByRole("region", { name: "Word Lists" });
const listRow = (name: string) => within(listsSection()).getByRole("group", { name });

/** A Family whose Active List is "Test" with `words`; returns its codes. */
async function familyWithList(kv: KV, words: string[]) {
  openDevice(serverFetch(kv));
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
  openDevice(serverFetch(kv), `/join#${code}`);
  await screen.findByText(/שלום Noa/);
  reopenApp(serverFetch(kv), route);
}

const trickyButton = () => screen.queryByRole("button", { name: /^🔁 Tricky words/ });
const hebrewOf = (english: string) => vocabularyWords.find((w) => w.english === english)!.hebrew;
// The game ignores taps for a moment after a wrong pairing, while it shows it.
const afterWrongPairing = () => act(() => new Promise((r) => setTimeout(r, 850)));

/** Pairs an English Word with a Hebrew one in Match. */
async function pair(english: string, hebrew: string) {
  fireEvent.click(screen.getByRole("button", { name: english }));
  fireEvent.click(screen.getByRole("button", { name: hebrew }));
  if (hebrew !== hebrewOf(english)) await afterWrongPairing();
}

/** Renames a Word in the Settings Word Bank editor and waits for the change to settle. */
async function renameWord(english: string, newEnglish: string) {
  fireEvent.click(screen.getByRole("button", { name: `Edit ${english}` }));
  fireEvent.change(screen.getByPlaceholderText("English"), { target: { value: newEnglish } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /שמירה/ })); });
  await screen.findByRole("group", { name: newEnglish });
}

const nextMatchRound =() => fireEvent.click(screen.getByRole("button", { name: /סיבוב הבא/ }));

/** A letter tile still waiting to be placed (the answer slots come first and can show the same letter). */
const tile = (letter: string) => screen.getAllByRole("button", { name: letter }).filter((b) => !(b as HTMLButtonElement).disabled).pop()!;

describe("Mistakes and Tricky Words", () => {
  afterEach(() => { cleanup(); localStorage.clear(); progressWrites = []; vi.restoreAllMocks(); });

  it("a wrong Match pairing makes a Tricky Word, which the Parent Device sees on the list", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(kv, ["Dog", "Cat"]);
    await joinedDevice(kv, childCode, "/match");
    expect(trickyButton()).toBeNull();

    await pair("Dog", "חתול");
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (1)");

    await joinedDevice(kv, parentCode, "/settings");
    expect(within(listRow("Test")).getByText("🔁 Dog")).toBeTruthy();
  });

  it("2 correct answers in a row clear a Tricky Word", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Dog", "Cat"]);
    await joinedDevice(kv, childCode, "/match");
    await pair("Dog", "חתול");
    await pair("Dog", "כלב");
    await pair("Cat", "חתול");
    expect(trickyButton()).not.toBeNull();

    nextMatchRound();
    await pair("Dog", "כלב");
    expect(trickyButton()).toBeNull();
  });

  it("a wrong answer after a correct one starts the count again", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Dog", "Cat"]);
    await joinedDevice(kv, childCode, "/match");
    await pair("Dog", "חתול");
    await pair("Dog", "כלב");
    await pair("Cat", "חתול");
    nextMatchRound();
    await pair("Dog", "חתול");
    await pair("Dog", "כלב");
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (1)");
  });

  it("several wrong letters in one Spelling round count as one Mistake", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Dog", "Cat"]);
    await joinedDevice(kv, childCode, "/spelling");
    const word = screen.queryByText("כלב") ? "DOG" : "CAT";
    // Two letters placed first, where neither belongs; each wrong letter is taken back off its slot.
    for (const wrong of [word[1], word[2]]) {
      fireEvent.click(tile(wrong));
      await waitFor(() => expect(screen.getAllByRole("button", { name: wrong })).toHaveLength(1), { timeout: 1000 });
    }
    for (const letter of word) fireEvent.click(tile(letter));

    expect(progressWrites).toEqual([{ word: word.toLowerCase(), correctStreak: 0 }]);
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (1)");
  });

  it("Tricky Practice plays only the Tricky Words", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Dog", "Cat", "Sun"]);
    await joinedDevice(kv, childCode, "/match");
    await pair("Dog", "חתול");
    await pair("Cat", "שמש");
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (2)");

    fireEvent.click(trickyButton()!);
    expect(screen.getAllByText(/^(Dog|Cat|Sun)$/).map((b) => b.textContent).sort()).toEqual(["Cat", "Dog"]);
  });

  it("renaming a Tricky Word keeps it Tricky, on the Parent and Child Devices", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(kv, ["Dog", "Cat"]);
    await joinedDevice(kv, childCode, "/match");
    await pair("Dog", "חתול");

    await joinedDevice(kv, parentCode, "/settings");
    await renameWord("Dog", "Puppy");
    expect(await within(listRow("Test")).findByText("🔁 Puppy")).toBeTruthy();

    await joinedDevice(kv, childCode, "/match");
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (1)");
  });

  it("renaming a Tricky Word on a Guest Device keeps it Tricky", async () => {
    const fetchApi = vi.fn(fakeFetch());
    openDevice(fetchApi, "/match");
    const [english, other] = vocabularyWords.filter((w) => screen.queryByRole("button", { name: w.english }));
    await pair(english.english, other.hebrew);

    reopenApp(fetchApi, "/settings");
    await renameWord(english.english, "Renamed");
    reopenApp(fetchApi, "/match");
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (1)");
  });

  it("a Guest Device keeps its progress on the device", async () => {
    const fetchApi = vi.fn(fakeFetch());
    openDevice(fetchApi, "/match");
    const [english, other] = vocabularyWords.filter((w) => screen.queryByRole("button", { name: w.english }));
    await pair(english.english, other.hebrew);
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (1)");

    reopenApp(fetchApi, "/match");
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (1)");
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("Progress while the Child Device is offline", () => {
  afterEach(() => { cleanup(); localStorage.clear(); progressWrites = []; });

  it("keeps playing offline, then sends the progress in order once back online, nothing lost or doubled", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(kv, ["Dog", "Cat", "Sun"]);
    await joinedDevice(kv, childCode, "/match");

    // The fake server stops answering, as when the phone loses its internet.
    let online = false;
    const server = serverFetch(kv);
    const flakyFetch: typeof fetch = (input, init) => online ? server(input, init) : Promise.reject(new TypeError("Failed to fetch"));
    reopenApp(flakyFetch, "/match");
    expect(await screen.findByRole("status", { name: "Offline" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    await pair("Dog", "חתול");
    await pair("Dog", "כלב");
    // Reopening the app offline keeps what was played.
    reopenApp(flakyFetch, "/match");
    await pair("Cat", "שמש");
    expect(trickyButton()?.textContent).toBe("🔁 Tricky words (2)");
    expect(progressWrites).toEqual([]);

    online = true;
    act(() => { window.dispatchEvent(new Event("online")); });
    await waitFor(() => expect(progressWrites).toHaveLength(3));
    expect(progressWrites).toEqual([
      { word: "dog", correctStreak: 0 },
      { word: "dog", correctStreak: 1 },
      { word: "cat", correctStreak: 0 },
    ]);
    await waitFor(() => expect(screen.queryByRole("status", { name: "Offline" })).toBeNull());

    // Another reconnect has nothing left to send.
    act(() => { window.dispatchEvent(new Event("online")); });
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(progressWrites).toHaveLength(3);

    await joinedDevice(kv, parentCode, "/settings");
    expect(within(listRow("Test")).getByText("🔁 Dog, Cat")).toBeTruthy();
  });
});
