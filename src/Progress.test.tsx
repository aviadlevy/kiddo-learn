import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, cleanup, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { vocabularyWords } from "./data/learningData";
import { askedWord, childRow, countingFetch, playMathRound, createActiveList, createList, createFamily, familyWithList, joinedDevice, openDevice, progressListRow as listRow, readFamily, reopenApp, setLevel, settled, takeMockTest, tile } from "./test/familyApp";
import { textOf, withEmoji } from "./test/textOf";

const progressLink = () => screen.queryAllByRole("link", { name: "📈 התקדמות" })[0] ?? null;
const nextTest = () => screen.queryByRole("region", { name: "המבחן הבא" });

/** Lets a day pass on every device's clock. */
const nextDay = () => vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));

describe("Progress page", () => {
  beforeEach(() => {
    // Only Date is faked, so the app's own timers and waitFor still run; local days are deterministic.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 8, 10, 0));
  });
  afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); });

  it("the Progress button shows on a Parent Device only", async () => {
    const kv = memoryKV();
    openDevice(countingFetch(kv), "/english");
    expect(progressLink()).toBeNull();

    const { childCode } = await createFamily(countingFetch(kv));
    fireEvent.click(progressLink()!);
    expect(await screen.findByRole("heading", { name: "📈 התקדמות" })).toBeTruthy();
    // A new Family has nothing to show yet.
    expect(screen.getByText(/עוד אין נתונים/)).toBeTruthy();
    expect(nextTest()).toBeNull();

    await joinedDevice(countingFetch(kv), childCode, "/english");
    expect(progressLink()).toBeNull();
  });

  it("shows the next test and every Word List after the Child took several Mock Tests", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"], "2026-11-12");
    await createList("Pets", ["Dog", "Cat"]);
    await createList("Past", ["Dog", "Sun"], "2026-11-01");
    await createList("Later", ["Cat", "Sun"], "2026-12-01");

    await joinedDevice(countingFetch(kv), childCode, "/english");
    await takeMockTest(kv, ["Dog", "Cat"]);
    nextDay();
    fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);
    await takeMockTest(kv);
    nextDay();
    fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);
    // Dog and Cat are now answered right twice in a row, so only Sun stays Tricky.
    await takeMockTest(kv, ["Sun"]);

    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    const next = (await screen.findByRole("region", { name: "המבחן הבא" }));
    expect(textOf(within(next).getByRole("heading", { level: 2 }))).toBe("🎯 המבחן הבא: Test");
    // Two days have passed since the 8th: the 12th is 2 days away.
    expect(within(next).getByText("עוד 2 ימים")).toBeTruthy();
    expect(within(next).getByRole("img", { name: /ציוני מבחני תרגול/ }).getAttribute("aria-label")).toBe("ציוני מבחני תרגול: 1/3, 3/3, 2/3");
    expect(within(next).getByText("Sun")).toBeTruthy();
    expect(within(next).queryByText("Dog")).toBeNull();

    expect(textOf(listRow("Test"))).toMatch(/📊 2\/3/);
    expect(within(listRow("Test")).getByLabelText("ירידה")).toBeTruthy();
    expect(textOf(listRow("Test"))).toMatch(/🔁 1/);
    expect(textOf(listRow("Pets"))).toMatch(/עוד אין מבחן תרגול/);
    expect(textOf(listRow("Pets"))).toMatch(/🔁 0/);
  });

  it("the trend arrow points up after a better Mock Test, and is level after an equal one", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(countingFetch(kv), childCode, "/english");
    await takeMockTest(kv, ["Dog"]);
    fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);
    await takeMockTest(kv);

    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    await screen.findByRole("region", { name: "כל רשימות המילים" });
    expect(within(listRow("Test")).getByLabelText("עלייה")).toBeTruthy();
    // No list has a Test Date ahead, so there's no next test.
    expect(nextTest()).toBeNull();

    await joinedDevice(countingFetch(kv), childCode, "/english");
    await takeMockTest(kv);
    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    await screen.findByRole("region", { name: "כל רשימות המילים" });
    expect(within(listRow("Test")).getByLabelText("ללא שינוי")).toBeTruthy();
  });
});

/** Plays a whole Match round right: every Word on the board paired with its Hebrew. */
function playMatchRound() {
  for (const { english, hebrew } of vocabularyWords.filter((w) => screen.queryByRole("button", { name: w.english }))) {
    fireEvent.click(screen.getByRole("button", { name: english }));
    fireEvent.click(screen.getByRole("button", { name: hebrew }));
  }
  expect(screen.getByText("סיבוב הבא ◀")).toBeTruthy();
}
/** Lets the app's own short delays pass in real time (only Date is faked). */
const pause = (ms: number) => act(() => new Promise<void>((done) => setTimeout(done, ms)));
/** Plays a whole Memory game by turning pairs of cards until every card is matched. */
async function playMemory() {
  const cards = () => within(screen.getByRole("group", { name: "קלפים" })).getAllByRole("button");
  const hidden = () => cards().filter((c) => textOf(c) === "❓");
  for (let tries = 0; hidden().length > 0; tries++) {
    if (tries > 10) throw new Error(cards().map((c) => c.textContent).join("|"));
    const [first, ...rest] = hidden();
    for (const second of rest) {
      fireEvent.click(first);
      fireEvent.click(second);
      await pause(950);
      if (textOf(first) !== "❓") break;
    }
  }
  await screen.findByText("!כל הכבוד");
}
/** In the Spelling game, spells the Word asked, backwards when `misspell`, then moves to the next Word. */
function spell(misspell: boolean) {
  const letters = askedWord().toUpperCase().split("");
  for (const letter of misspell ? letters.reverse() : letters) fireEvent.click(tile(letter));
  fireEvent.click(screen.getByRole("button", { name: /מילה הבאה/ }));
}
const activity = () => screen.getByRole("region", { name: "פעילות" });
const strip = () => within(activity()).getByRole("list", { name: "14 הימים האחרונים" });
const daysPlayed = () => within(strip()).getAllByRole("listitem").filter((d) => d.getAttribute("aria-label")!.endsWith("שיחקו ✅")).map((d) => d.getAttribute("aria-label"));
/** A fake server the device reaches only while `online.now`, counting the Daily Activity it saves. */
function flakyServer(kv: KV) {
  const fetchApi = countingFetch(kv);
  const state = { now: true, activitySaves: 0 };
  const fetchFn: typeof fetch = async (input, init) => {
    if (!state.now) throw new TypeError("Failed to fetch");
    const res = await fetchApi(input, init);
    if (String(input) === "/api/family/activity" && res.ok) state.activitySaves++;
    return res;
  };
  return { fetchFn, state };
}

describe("Daily Activity", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 8, 10, 0));
  });
  afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); });

  it("shows the Child's days played, this week's answers and accuracy, the top games, and accuracy per level", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    // The 8th, at Easy: a Match round all right, then a Mock Test with Dog wrong.
    await joinedDevice(countingFetch(kv), childCode, "/match");
    playMatchRound();
    fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);
    await takeMockTest(kv, ["Dog"]);
    await settled(kv);

    // The 9th, at Hard: a Memory game, then two Spelling Words, the first misspelled.
    nextDay();
    reopenApp(countingFetch(kv), "/memory");
    setLevel("hard");
    await playMemory();
    reopenApp(countingFetch(kv), "/spelling");
    spell(true);
    spell(false);
    await settled(kv);

    nextDay();
    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    await screen.findByRole("region", { name: "פעילות" });
    expect(within(strip()).getAllByRole("listitem")).toHaveLength(14);
    expect(daysPlayed()).toEqual(["8/11 שיחקו ✅", "9/11 שיחקו ✅"]);
    // Easy: Match 3 of 3 and the Mock Test 2 of 3; Hard: Spelling 1 of 2.
    expect(within(activity()).getByText("השבוע: 8 תשובות · 75% נכונות")).toBeTruthy();
    expect(within(activity()).getByText(withEmoji("רמה עיקרית: 🌱 קל"))).toBeTruthy();
    expect(textOf(within(activity()).getByRole("list", { name: "דיוק לפי רמה" }))).toBe("🌱 קל: 83% (5/6)🔥 קשה: 50% (1/2)");
    expect(within(activity()).getByText(withEmoji("משחקים מובילים: ✏️ איות ×2 · 🧠 זיכרון ×1 · 🔗 התאמה ×1"))).toBeTruthy();
  });

  it("Letters counts each letter opened once per visit, however often it's tapped", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/letters");
    const letter = (upper: string) => screen.getByRole("button", { name: new RegExp(`^${upper}`) });
    fireEvent.click(letter("A"));
    fireEvent.click(letter("A"));
    fireEvent.click(letter("B"));
    // A new visit counts A again.
    reopenApp(countingFetch(kv), "/letters");
    fireEvent.click(letter("A"));
    await settled(kv);

    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    expect(within(await screen.findByRole("region", { name: "פעילות" })).getByText(withEmoji("משחקים מובילים: 🔤 אותיות ×3"))).toBeTruthy();
  });

  it("before the Child plays, the Activity section says so", async () => {
    const kv = memoryKV();
    await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    fireEvent.click(screen.getAllByRole("link", { name: "📈 התקדמות" })[0]);
    expect(within(await screen.findByRole("region", { name: "פעילות" })).getByText(/עוד לא שיחקו/)).toBeTruthy();
  });

  it("practice offline reaches the Parent once back online, as one tally for the day that keeps counting", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    const server = flakyServer(kv);
    await joinedDevice(server.fetchFn, childCode, "/match");
    server.state.now = false;
    playMatchRound();
    fireEvent.click(screen.getByText("סיבוב הבא ◀"));
    playMatchRound();
    // Reopened while still offline: the day's tally stays on the device.
    reopenApp(server.fetchFn, "/match");
    await screen.findByRole("status", { name: "אין חיבור" });

    server.state.now = true;
    act(() => { window.dispatchEvent(new Event("online")); });
    await settled(kv);
    // Two rounds of answers offline, yet one tally for the day reaches the server.
    expect(server.state.activitySaves).toBe(1);
    // After a read, more play adds to the day's tally rather than starting over.
    playMatchRound();
    await settled(kv);

    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    await screen.findByRole("region", { name: "פעילות" });
    expect(within(activity()).getByText("השבוע: 9 תשובות · 100% נכונות")).toBeTruthy();
    expect(within(activity()).getByText(withEmoji("משחקים מובילים: 🔗 התאמה ×3"))).toBeTruthy();
  });

  it("during play the day's tally is sent at most once a minute, and the rest when the app goes to the background", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    const server = flakyServer(kv);
    await joinedDevice(server.fetchFn, childCode, "/english");
    reopenApp(server.fetchFn, "/match", 60_000);
    playMatchRound();
    await settled(kv);
    // Three answers and a round, yet only the first tally went out: the rest waits, so KV isn't written on every tap.
    expect(server.state.activitySaves).toBe(1);

    vi.setSystemTime(new Date(Date.now() + 2_000));
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    await waitFor(() => expect(server.state.activitySaves).toBe(2));
    visibility.mockRestore();

    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    await screen.findByRole("region", { name: "פעילות" });
    expect(within(activity()).getByText("השבוע: 3 תשובות · 100% נכונות")).toBeTruthy();
    expect(within(activity()).getByText(withEmoji("משחקים מובילים: 🔗 התאמה ×1"))).toBeTruthy();
  });

  it("a Parent Device and a Guest Device record no Daily Activity", async () => {
    const kv = memoryKV();
    const server = flakyServer(kv);
    openDevice(server.fetchFn, "/match");
    playMatchRound();
    await createFamily(server.fetchFn);
    await createActiveList(["Dog", "Cat", "Sun"]);
    reopenApp(server.fetchFn, "/match");
    playMatchRound();
    await settled(kv);
    expect(server.state.activitySaves).toBe(0);

    reopenApp(server.fetchFn, "/progress");
    expect(within(await screen.findByRole("region", { name: "פעילות" })).getByText(/עוד לא שיחקו/)).toBeTruthy();
  });
});

/** In Settings, renames a Word in the Word Bank editor and waits for the change to settle. */
async function renameWord(english: string, newEnglish: string) {
  fireEvent.click(screen.getByRole("button", { name: `עריכת המילה ${english}` }));
  fireEvent.change(screen.getByPlaceholderText("באנגלית"), { target: { value: newEnglish } });
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: /שמירה/ })); });
  await screen.findByRole("group", { name: newEnglish });
}
const problemWords = () => screen.getByRole("region", { name: "מילים בעייתיות" });
const problemRows = () => within(problemWords()).getAllByRole("listitem").map(textOf);
const home = () => fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);

describe("Problem Words", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 8, 10, 0));
  });
  afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); vi.restoreAllMocks(); });

  it("lists the Words with the most Mistakes in the last 30 days, in English and Hebrew, marking those Tricky now", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    // 30 days before the Parent looks, so a day past the window: Sun wrong, which has aged out.
    await joinedDevice(countingFetch(kv), childCode, "/english");
    await takeMockTest(kv, ["Sun"]);
    await settled(kv);

    for (let i = 0; i < 30; i++) nextDay();
    reopenApp(countingFetch(kv), "/english");
    await takeMockTest(kv, ["Dog", "Cat"]);
    home();
    await takeMockTest(kv, ["Dog"]);
    home();
    // Cat is now right twice in a row, so no longer Tricky; Dog has been right once since its last Mistake.
    await takeMockTest(kv);
    await settled(kv);

    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    await screen.findByRole("region", { name: "מילים בעייתיות" });
    expect(problemRows()).toEqual(["Dog · כלב×2🔁", "Cat · חתול×1"]);
    expect(within(problemWords()).getAllByRole("img", { name: "מאתגרת עכשיו" })).toHaveLength(1);
  });

  it("counts Mistakes in Match and Spelling, and a renamed Word's past Mistakes show under its old key", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(countingFetch(kv), childCode, "/match");
    fireEvent.click(screen.getByRole("button", { name: "Dog" }));
    fireEvent.click(screen.getByRole("button", { name: "חתול" }));
    await pause(850);
    // At Hard there's no letter-by-letter help, so a misspelled Word finishes as one wrong answer.
    // With Math.random at 0, Spelling's shuffle of Dog, Cat, Sun asks Cat first, so Cat and Dog each get one Mistake.
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    reopenApp(countingFetch(kv), "/spelling");
    setLevel("hard");
    expect(askedWord()).toBe("Cat");
    spell(true);
    random.mockRestore();
    await settled(kv);

    await joinedDevice(countingFetch(kv), parentCode, "/settings");
    await renameWord("Dog", "Puppy");
    // The rename moves Dog's progress on the server; read Progress only once it has.
    await settled(kv);
    reopenApp(countingFetch(kv), "/progress");
    await screen.findByRole("region", { name: "מילים בעייתיות" });
    // Renamed, Dog's Mistakes moved to Puppy's Tricky status but stay in the day's tally under "dog".
    expect(problemRows().sort()).toEqual(["Cat · חתול×1🔁", "dog×1"].sort());
  });

  it("shows only the 10 Words with the most Mistakes", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    // 12 Words with Mistakes, w1 once up to w12 twelve times, as a Play Device would send the day.
    const mistakes = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`w${i + 1}`, i + 1]));
    const body = JSON.stringify({ date: "2026-11-08", levels: {}, rounds: {}, mistakes });
    expect((await callApi(kv)("PUT", "/api/family/activity", { code: childCode, body })).status).toBe(204);

    reopenApp(countingFetch(kv), "/progress");
    await screen.findByRole("region", { name: "מילים בעייתיות" });
    // The page shows once the device reads the Family, the day included.
    await waitFor(() => expect(problemRows()).toEqual(Array.from({ length: 10 }, (_, i) => `w${12 - i}×${12 - i}`)));
  });

  it("with no Mistakes in the last 30 days, says so", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(countingFetch(kv), childCode, "/match");
    playMatchRound();
    await settled(kv);
    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    expect(within(await screen.findByRole("region", { name: "מילים בעייתיות" })).getByText(/אין טעויות ב-30 הימים האחרונים/)).toBeTruthy();
  });
});

describe("Math in Daily Activity", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 8, 10, 0));
  });
  afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); });

  const TOPIC = "/math/add-subtract-10";
  /** The first Child's Daily Activity, as the Parent's read returns it. */
  const activityOf = async (kv: KV, parentCode: string) =>
    (await readFamily<{ children: { activity: Record<string, { math?: { rounds: Record<string, number> } }> }[] }>(kv, parentCode)).children[0].activity;
  const math = () => screen.getByRole("region", { name: "חשבון" });
  const topicRows = () => within(math()).queryAllByRole("listitem").map(textOf);
  /** On a Parent Device's Settings, sets Noa's Grade. */
  async function setGrade(letter: string) {
    fireEvent.click(within(childRow("Noa")).getByRole("button", { name: "עריכה" }));
    const form = within(screen.getByRole("region", { name: "ילדים" })).getByRole("form", { name: "Noa" });
    fireEvent.click(within(within(form).getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: letter }));
    fireEvent.click(within(form).getByRole("button", { name: "שמירה" }));
    await waitFor(() => expect(childRow("Noa").textContent).toContain(`כיתה ${letter}`));
  }

  it("a Play Device's Math rounds count per Topic, and the Progress page lists the last 30 days' under Math, apart from English", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(countingFetch(kv));
    await setGrade("א׳");
    // A round 30 days before the Parent looks, so a day past the window.
    await joinedDevice(countingFetch(kv), childCode, TOPIC);
    playMathRound(5);
    await settled(kv);

    for (let i = 0; i < 30; i++) nextDay();
    reopenApp(countingFetch(kv), TOPIC);
    playMathRound(1);
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    playMathRound(2);
    await settled(kv);

    // A Grade change since leaves the earlier Math as it was.
    await joinedDevice(countingFetch(kv), parentCode, "/settings");
    await setGrade("ד׳");
    reopenApp(countingFetch(kv), "/progress");
    await screen.findByRole("region", { name: "חשבון" });
    // First tries only: 20 answers, 3 of them wrong.
    expect(topicRows()).toEqual(["➕ חיבור וחיסור עד 10: 20 תשובות · 85% נכונות · 2 סיבובים"]);
    // Today shows as played (the round 30 days back is outside the 14), but English's week tally doesn't count Math.
    expect(daysPlayed()).toHaveLength(1);
    expect(within(activity()).getByText("השבוע: אין תשובות באנגלית")).toBeTruthy();
  });

  it("a visit to the Clock Lesson counts as one round of it in Daily Activity", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(countingFetch(kv));
    await setGrade("א׳");
    await joinedDevice(countingFetch(kv), childCode, "/math/clock");
    await screen.findByRole("region", { name: "שיעור השעון" });
    await settled(kv);
    const rounds = Object.values(await activityOf(kv, parentCode)).map((day) => day.math?.rounds);
    expect(rounds).toEqual([{ "clock-lesson": 1 }]);
  });

  it("a Grade without the Clock Lesson is sent from it back to the hub, and records no round of it", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(countingFetch(kv));
    await setGrade("ד׳");
    await joinedDevice(countingFetch(kv), childCode, "/math/clock");
    await screen.findByRole("region", { name: "חשבון" });
    expect(window.location.pathname).toBe("/math");
    expect(screen.queryByRole("region", { name: "שיעור השעון" })).toBeNull();
    await settled(kv);
    expect(JSON.stringify(await activityOf(kv, parentCode))).not.toContain("clock-lesson");
  });

  it("a Guest Device and a Parent Device with no Playing Child record no Math", async () => {
    const kv = memoryKV();
    const server = flakyServer(kv);
    const pickGrade = () => fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: "א׳" }));
    openDevice(server.fetchFn, "/math");
    pickGrade();
    reopenApp(server.fetchFn, TOPIC);
    playMathRound(1);

    await createFamily(server.fetchFn);
    reopenApp(server.fetchFn, "/math");
    pickGrade();
    reopenApp(server.fetchFn, TOPIC);
    playMathRound(1);
    await settled(kv);
    expect(server.state.activitySaves).toBe(0);

    reopenApp(server.fetchFn, "/progress");
    expect(within(await screen.findByRole("region", { name: "חשבון" })).getByText(/עוד לא תרגלו/)).toBeTruthy();
    expect(topicRows()).toEqual([]);
  });
});

describe("Several Children", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 8, 10, 0));
  });
  afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); });

  const switcher = () => screen.queryByRole("radiogroup", { name: "ילד/ה" });
  const problemRows = () => within(screen.getByRole("region", { name: "מילים בעייתיות" })).getAllByRole("listitem").map(textOf);
  const daysPlayed = () => within(screen.getByRole("region", { name: "פעילות" })).queryAllByRole("listitem")
    .map((d) => d.getAttribute("aria-label")).filter((label) => label?.includes("✅"));
  const scores = () => within(screen.getByRole("region", { name: "המבחן הבא" })).queryByRole("img", { name: /ציוני מבחני תרגול/ })?.getAttribute("aria-label") ?? null;

  /** Records for `childId` what a Play Device would send: a Mock Test on `listId` with `wrong` missed, and the day's tally. */
  async function played(kv: KV, childCode: string, childId: string, listId: string, date: string, wrong: string[]) {
    const put = async (path: string, body: object) =>
      expect((await callApi(kv)("PUT", path, { code: childCode, body: JSON.stringify({ childId, ...body }) })).status).toBe(204);
    await put("/api/family/mock-test", { listId, score: 3 - wrong.length, total: 3, wrong });
    for (const word of wrong) await put("/api/family/progress", { word, correctStreak: 0 });
    const mistakes = Object.fromEntries(wrong.map((w) => [w, 1]));
    await put("/api/family/activity", { date, levels: { easy: { answers: 3, correct: 3 - wrong.length } }, rounds: { mockTest: 1 }, mistakes });
  }

  it("switching Child shows each Child's own Mock Tests, Tricky Words, Daily Activity and Problem Words", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"], "2026-11-12");
    const api = callApi(kv);
    expect((await api("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname: "Tom", emoji: "🦊" }) })).status).toBe(201);
    const { children, lists } = await (await api("GET", "/api/family", { code: parentCode })).json() as { children: { child: { id: string } }[]; lists: { id: string }[] };
    const [noa, tom] = children.map((c) => c.child.id);
    await played(kv, childCode, noa, lists[0].id, "2026-11-07", ["dog"]);
    await played(kv, childCode, tom, lists[0].id, "2026-11-08", ["cat", "sun"]);

    reopenApp(countingFetch(kv), "/progress");
    await waitFor(() => expect(switcher()).toBeTruthy());
    const choice = (name: string) => within(switcher()!).getByRole("radio", { name });
    expect(choice("🧒 Noa").getAttribute("aria-checked")).toBe("true");
    await waitFor(() => expect(scores()).toBe("ציוני מבחני תרגול: 2/3"));
    expect(textOf(listRow("Test"))).toMatch(/🔁 1/);
    expect(daysPlayed()).toEqual(["7/11 שיחקו ✅"]);
    expect(problemRows()).toEqual(["Dog · כלב×1🔁"]);

    fireEvent.click(choice("🦊 Tom"));
    expect(choice("🦊 Tom").getAttribute("aria-checked")).toBe("true");
    expect(scores()).toBe("ציוני מבחני תרגול: 1/3");
    expect(textOf(listRow("Test"))).toMatch(/🔁 2/);
    expect(daysPlayed()).toEqual(["8/11 שיחקו ✅"]);
    expect(problemRows().sort()).toEqual(["Cat · חתול×1🔁", "Sun · שמש×1🔁"]);
  });

  it("with one Child there is no switcher", async () => {
    const kv = memoryKV();
    await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    reopenApp(countingFetch(kv), "/progress");
    await screen.findByRole("region", { name: "כל רשימות המילים" });
    expect(switcher()).toBeNull();
  });
});
