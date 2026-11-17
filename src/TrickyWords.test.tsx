import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import { vocabularyWords } from "./data/learningData";
import { createDeviceTransport } from "./family/transport";
import { callApi, fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { afterDelay, createActiveList, createFamily, createList, familyWithList, joinedDevice, openDevice, pickList, progressListRow, reopenApp } from "./test/familyApp";

/** Progress writes the app sent to the fake server, as JSON bodies. */
let progressWrites: unknown[] = [];

function serverFetch(kv: KV): typeof fetch {
  const fetchApi = fakeFetch(kv);
  return (input, init) => {
    if (String(input) === "/api/family/progress") progressWrites.push(JSON.parse(String(init?.body)));
    return fetchApi(input, init);
  };
}

/** The progress a Guest Device keeps, as the app reads it back from the device. */
const guestProgress = () => createDeviceTransport(fakeFetch()).loadGuestProgress();
const trickyButton = () => screen.queryByRole("button", { name: /^🔁 מילים מאתגרות/ });
const rocket = { english: "Rocket", hebrew: "חללית", emoji: "🚀", category: "Custom" };
const hebrewOf = (english: string) => [...vocabularyWords, rocket].find((w) => w.english === english)!.hebrew;
/** Pairs an English Word with a Hebrew one in Match. */
async function pair(english: string, hebrew: string) {
  fireEvent.click(screen.getByRole("button", { name: english }));
  if (hebrew === hebrewOf(english)) {
    fireEvent.click(screen.getByRole("button", { name: hebrew }));
    return;
  }
  // The game ignores taps for a moment after a wrong pairing, while it shows it.
  afterDelay(800, () => fireEvent.click(screen.getByRole("button", { name: hebrew })));
}

/** Renames a Word in the Settings Word Bank editor and waits for the change to settle. */
async function renameWord(english: string, newEnglish: string) {
  fireEvent.click(screen.getByRole("button", { name: `עריכת המילה ${english}` }));
  fireEvent.change(screen.getByPlaceholderText("באנגלית"), { target: { value: newEnglish } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /שמירה/ })); });
  await screen.findByRole("group", { name: newEnglish });
}

const nextMatchRound = () => fireEvent.click(screen.getByRole("button", { name: /סיבוב הבא/ }));

/** A letter tile still waiting to be placed (the answer slots come first and can show the same letter). */
const tile = (letter: string) => screen.getAllByRole("button", { name: letter }).filter((b) => !(b as HTMLButtonElement).disabled).pop()!;

describe("Mistakes and Tricky Words", () => {
  afterEach(() => { cleanup(); localStorage.clear(); progressWrites = []; vi.restoreAllMocks(); });

  it("a wrong Match pairing makes a Tricky Word, which the Parent Device counts on the Child's progress", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
    expect(trickyButton()).toBeNull();

    await pair("Dog", "חתול");
    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (1)");

    await joinedDevice(serverFetch(kv), parentCode, "/progress");
    expect(progressListRow("Test").textContent).toMatch(/🔁 1/);
  });

  it("2 correct answers in a row clear a Tricky Word", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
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
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
    await pair("Dog", "חתול");
    await pair("Dog", "כלב");
    await pair("Cat", "חתול");
    nextMatchRound();
    await pair("Dog", "חתול");
    await pair("Dog", "כלב");
    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (1)");
  });

  it("several wrong letters in one Spelling round count as one Mistake", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(serverFetch(kv), childCode, "/spelling");
    const word = screen.queryByText("כלב") ? "DOG" : "CAT";
    // Two letters placed first, where neither belongs; each wrong letter is taken back off its slot.
    for (const wrong of [word[1], word[2]]) {
      afterDelay(600, () => fireEvent.click(tile(wrong)));
      expect(screen.getAllByRole("button", { name: wrong })).toHaveLength(1);
    }
    for (const letter of word) fireEvent.click(tile(letter));

    expect(progressWrites).toMatchObject([{ word: word.toLowerCase(), correctStreak: 0 }]);
    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (1)");
  });

  it("Tricky Practice plays only the Tricky Words", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
    await pair("Dog", "חתול");
    await pair("Cat", "שמש");
    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (2)");

    fireEvent.click(trickyButton()!);
    expect(screen.getAllByText(/^(Dog|Cat|Sun)$/).map((b) => b.textContent).sort()).toEqual(["Cat", "Dog"]);
  });

  it("Match with only 1 Tricky Word keeps the Tricky Practice toggle and says why it can't play", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
    await pair("Dog", hebrewOf("Cat"));
    fireEvent.click(trickyButton()!);

    expect(screen.getByText(/צריך לפחות 2 מילים מאתגרות/)).toBeTruthy();
    expect(screen.queryByText(/בחרו קטגוריה אחרת/)).toBeNull();
    fireEvent.click(trickyButton()!);
    expect(trickyButton()?.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "Dog" })).toBeTruthy();
  });

  it("in Tricky Practice, a picked category left with 1 Tricky Word falls back to all of them", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
    await pair("Dog", hebrewOf("Cat"));
    await pair("Cat", hebrewOf("Sun"));
    await pair("Sun", hebrewOf("Dog"));
    fireEvent.click(trickyButton()!);
    fireEvent.click(screen.getByRole("button", { name: "קטגוריה" }));
    fireEvent.click(screen.getByRole("button", { name: /^Animals/ }));
    await pair("Dog", hebrewOf("Dog"));
    await pair("Cat", hebrewOf("Cat"));
    nextMatchRound();
    // A second right answer in a row clears Dog, leaving Animals with only Cat.
    await pair("Dog", hebrewOf("Dog"));

    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (2)");
    expect(screen.queryByText(/צריך לפחות 2/)).toBeNull();
    // The next deal plays every Tricky Word again: Sun isn't an Animal.
    fireEvent.click(screen.getByRole("button", { name: /התחל מחדש/ }));
    expect(screen.getByRole("button", { name: "Sun" })).toBeTruthy();
  });

  it("picking another list ends Tricky Practice", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await createList("Pets", ["Dog", "Cat"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
    await pair("Dog", "חתול");
    await pair("Cat", "שמש");
    fireEvent.click(trickyButton()!);
    expect(trickyButton()?.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);
    expect(trickyButton()?.getAttribute("aria-pressed")).toBe("true");
    await pickList("Pets");
    expect(trickyButton()?.getAttribute("aria-pressed")).toBe("false");
  });

  it("Tricky Practice in Spelling plays only the Tricky Words, and ends once none are left", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
    await pair("Dog", hebrewOf("Cat"));

    reopenApp(serverFetch(kv), "/spelling");
    fireEvent.click(trickyButton()!);
    for (let round = 0; round < 2; round++) {
      // Only Dog is Tricky, so every round asks for it.
      expect(screen.getByRole("img", { name: "רמז" }).textContent).toBe(vocabularyWords.find((w) => w.english === "Dog")!.emoji);
      for (const letter of "DOG") fireEvent.click(tile(letter));
      if (round === 0) fireEvent.click(screen.getByRole("button", { name: /מילה הבאה/ }));
    }

    // 2 correct in a row clear Dog: Tricky Practice ends and Spelling plays the whole list again.
    expect(trickyButton()).toBeNull();
    expect(screen.getByRole("img", { name: "רמז" })).toBeTruthy();
  });

  it("renaming a Tricky Word keeps it Tricky, on the Parent and Play Devices", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");
    await pair("Dog", "חתול");

    await joinedDevice(serverFetch(kv), parentCode, "/settings");
    await renameWord("Dog", "Puppy");
    reopenApp(serverFetch(kv), "/progress");
    // The list now holds Puppy, so its count shows the progress moved with the rename.
    await waitFor(() => expect(progressListRow("Test").textContent).toMatch(/🔁 1/));

    await joinedDevice(serverFetch(kv), childCode, "/match");
    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (1)");
  });

  it("merging a Tricky Word onto a cleared one keeps it Tricky on the Play Device that cleared it", async () => {
    const kv = memoryKV();
    const api = callApi(kv);
    const { parentCode, childCode } = await createFamily(serverFetch(kv));
    await api("PUT", "/api/family/words", { code: parentCode, body: JSON.stringify({ kind: "added", key: "rocket", word: rocket }) });
    reopenApp(serverFetch(kv), "/settings");
    await screen.findByRole("group", { name: "Rocket" });
    await createActiveList(["Rocket", "Cat", "Dog"]);

    // On the Play Device, Cat is cleared (2 correct in a row since its Mistake) and Rocket is still Tricky.
    await joinedDevice(serverFetch(kv), childCode, "/match");
    await pair("Cat", hebrewOf("Dog"));
    await pair("Cat", hebrewOf("Cat"));
    await pair("Rocket", hebrewOf("Dog"));
    await pair("Rocket", hebrewOf("Rocket"));
    await pair("Dog", hebrewOf("Dog"));
    nextMatchRound();
    await pair("Cat", hebrewOf("Cat"));
    await waitFor(() => expect(progressWrites).toHaveLength(5));
    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (1)");

    // Meanwhile a Parent renames Rocket onto Cat, which merges them: as the Settings editor does it.
    const { lists } = await (await api("GET", "/api/family", { code: parentCode })).json() as { lists: { id: string }[] };
    await api("PUT", `/api/family/lists/${lists[0].id}`, { code: parentCode, body: JSON.stringify({ name: "Test", testDate: null, words: ["cat", "dog"] }) });
    await api("PUT", "/api/family/words", { code: parentCode, body: JSON.stringify({ kind: "added", key: "rocket", word: null }) });
    await api("PUT", "/api/family/progress/move", { code: parentCode, body: JSON.stringify({ from: "rocket", to: "cat" }) });

    reopenApp(serverFetch(kv), "/match");
    await waitFor(() => expect(screen.queryByRole("status", { name: "רשימה פעילה" })?.textContent).toBe("📝 מתרגלים: Test (2 מילים)"));
    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (1)");
  });

  it("renaming a Tricky Word on a Guest Device keeps it Tricky", async () => {
    const fetchApi = vi.fn(fakeFetch());
    openDevice(fetchApi, "/match");
    const [english, other] = vocabularyWords.filter((w) => screen.queryByRole("button", { name: w.english }));
    await pair(english.english, other.hebrew);

    reopenApp(fetchApi, "/settings");
    await renameWord(english.english, "Renamed");
    expect(guestProgress()).toEqual({ renamed: 0 });
  });

  it("a Guest Device keeps its progress on the device", async () => {
    const fetchApi = vi.fn(fakeFetch());
    openDevice(fetchApi, "/match");
    const [english, other] = vocabularyWords.filter((w) => screen.queryByRole("button", { name: w.english }));
    await pair(english.english, other.hebrew);

    reopenApp(fetchApi, "/match");
    expect(guestProgress()).toEqual({ [english.english.toLowerCase()]: 0 });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("offers Tricky Practice only on a Word List, not on All Words", async () => {
    const fetchApi = vi.fn(fakeFetch());
    openDevice(fetchApi, "/match");
    const [english, other] = vocabularyWords.filter((w) => screen.queryByRole("button", { name: w.english }));
    await pair(english.english, other.hebrew);
    expect(trickyButton()).toBeNull();
  });
});

describe("Progress while the Play Device is offline", () => {
  afterEach(() => { cleanup(); localStorage.clear(); progressWrites = []; });

  it("keeps playing offline, then sends the progress in order once back online, nothing lost or doubled", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(serverFetch(kv), childCode, "/match");

    // The fake server stops answering, as when the phone loses its internet.
    let online = false;
    const server = serverFetch(kv);
    const flakyFetch: typeof fetch = (input, init) => online ? server(input, init) : Promise.reject(new TypeError("Failed to fetch"));
    reopenApp(flakyFetch, "/match");
    expect(await screen.findByRole("status", { name: "אין חיבור" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    await pair("Dog", "חתול");
    await pair("Dog", "כלב");
    // Reopening the app offline keeps what was played.
    reopenApp(flakyFetch, "/match");
    await pair("Cat", "שמש");
    expect(trickyButton()?.textContent).toBe("🔁 מילים מאתגרות (2)");
    expect(progressWrites).toEqual([]);

    online = true;
    act(() => { window.dispatchEvent(new Event("online")); });
    await waitFor(() => expect(progressWrites).toHaveLength(3));
    // Each write names the Child it was given for.
    const read = await callApi(kv)("GET", "/api/family", { code: childCode });
    const childId = ((await read.json()) as { children: { child: { id: string } }[] }).children[0].child.id;
    expect(progressWrites).toEqual([
      { childId, word: "dog", correctStreak: 0 },
      { childId, word: "dog", correctStreak: 1 },
      { childId, word: "cat", correctStreak: 0 },
    ]);
    await waitFor(() => expect(screen.queryByRole("status", { name: "אין חיבור" })).toBeNull());

    // Another reconnect has nothing left to send.
    act(() => { window.dispatchEvent(new Event("online")); });
    await act(() => new Promise((r) => setTimeout(r, 50)));
    expect(progressWrites).toHaveLength(3);

    await joinedDevice(serverFetch(kv), parentCode, "/progress");
    expect(progressListRow("Test").textContent).toMatch(/🔁 2/);
  });
});
