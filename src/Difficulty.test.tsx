import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { vocabularyWords } from "./data/learningData";
import { createDeviceTransport, type Level } from "./family/transport";
import { callApi, fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "./test/fakeSpeech";
import { afterDelay, createFamily, familyWithList, joinedDevice, level, openDevice, reopenApp, setLevel } from "./test/familyApp";
import { textOf } from "./test/textOf";

const rocket = { english: "Rocket", hebrew: "חללית", emoji: "🚀", category: "Custom" };
const above = (level: "easy" | "medium") =>
  vocabularyWords.filter((w) => (level === "easy" ? w.difficulty !== "easy" : w.difficulty === "hard" || w.difficulty === "expert"));
/** Progress writes the app sent to the fake server, as JSON bodies. */
let progressWrites: unknown[] = [];

function serverFetch(kv: KV): typeof fetch {
  const fetchApi = fakeFetch(kv);
  return (input, init) => {
    if (String(input) === "/api/family/progress") progressWrites.push(JSON.parse(String(init?.body)));
    return fetchApi(input, init);
  };
}

const shown = (english: string) => screen.queryAllByText(english, { exact: true }).length > 0;

/** A Guest Device on All Words at `level`, with Rocket added by hand (no level), opened on `route`. */
function guestAt(level: string, route: string) {
  const kv = memoryKV();
  openDevice(kv, "/");
  createDeviceTransport(fakeFetch(kv)).saveWordBank({ added: [rocket], edits: {} });
  localStorage.setItem("difficulty-level", level);
  reopenApp(kv, route);
}

describe("Difficulty filters All Words", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("Vocabulary at Easy shows only easy Words, and a Word with no level", () => {
    guestAt("easy", "/vocabulary");
    expect(shown("Rocket")).toBe(true);
    expect(shown("Dog")).toBe(true);
    expect(above("easy").filter((w) => shown(w.english))).toEqual([]);
  });

  it("Vocabulary at Medium adds medium Words but no hard one", () => {
    guestAt("medium", "/vocabulary");
    expect(shown(vocabularyWords.find((w) => w.difficulty === "medium")!.english)).toBe(true);
    expect(above("medium").filter((w) => shown(w.english))).toEqual([]);
  });

  it("Match at Easy plays no medium or hard Word", () => {
    guestAt("easy", "/match");
    expect(screen.getAllByRole("button").length).toBeGreaterThan(10);
    expect(above("easy").filter((w) => shown(w.english))).toEqual([]);
  });

  it("an Active List plays every Word at Easy", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Dog", "Elephant"]);
    await joinedDevice(kv, childCode, "/vocabulary");
    expect(shown("Elephant")).toBe(true);
    reopenApp(kv, "/match");
    expect(shown("Elephant")).toBe(true);
  });
});

/** A Play Device of a Family whose Active List is `words` (Dog and Cat by default), at `level`, opened on `route`. */
async function childAt(level: string, route: string, server: KV | typeof fetch = memoryKV(), words = ["Dog", "Cat"]) {
  const { childCode } = await familyWithList(server, words);
  await joinedDevice(server, childCode, "/vocabulary");
  setLevel(level as Level);
  reopenApp(server, route);
}

const keyboard = () => screen.queryByRole("textbox", { name: "הקלידו את המילה" });
const tiles = () => screen.queryByRole("group", { name: "אותיות" });
const type = (text: string) => fireEvent.change(keyboard()!, { target: { value: text } });

describe("Spelling at Expert", () => {
  afterEach(() => { cleanup(); localStorage.clear(); progressWrites = []; });

  it("types the Word with the keyboard instead of letter tiles", async () => {
    await childAt("expert", "/spelling");
    expect(keyboard()).not.toBeNull();
    expect(tiles()).toBeNull();
  });

  it("several wrong letters count as one Mistake, and a correct Word as a correct answer", async () => {
    await childAt("expert", "/spelling", serverFetch(memoryKV()));
    const word = screen.queryByText("כלב") ? "DOG" : "CAT";
    for (const text of ["Q", "QZ", "", word.slice(0, 1), word.slice(0, 1) + "X", word.slice(0, 1)]) type(text);
    type(word.toLowerCase());
    expect(within(screen.getByRole("group", { name: "תשובה" })).getAllByRole("button").map((b) => b.textContent).join("")).toBe(word);
    expect(progressWrites).toMatchObject([{ word: word.toLowerCase(), correctStreak: 0 }]);

    // Tricky Practice asks for the same Word again.
    fireEvent.click(screen.getByRole("button", { name: /^🔁 מילים מאתגרות/ }));
    type(word);
    expect(screen.getByText("מצוין!")).toBeTruthy();
    await waitFor(() => expect(progressWrites).toContainEqual(expect.objectContaining({ word: word.toLowerCase(), correctStreak: 1 })));
  });

  it("a phrase is typed with its space, and the input keeps what was typed", async () => {
    // An Active List needs 2 Words; the Food category leaves only Ice cream to spell.
    await childAt("expert", "/spelling", memoryKV(), ["Ice cream", "Dog"]);
    fireEvent.click(screen.getByRole("button", { name: /קטגוריה/ }));
    fireEvent.click(screen.getByRole("button", { name: /אוכל/ }));
    type("ice ");
    expect((keyboard() as HTMLInputElement).value).toBe("ice ");
    type("ice cream");
    expect((keyboard() as HTMLInputElement).value).toBe("ice cream");
    expect(screen.getByText("מצוין!")).toBeTruthy();
  });

  it("a wrong letter is corrected by editing the middle of the text", async () => {
    await childAt("expert", "/spelling", serverFetch(memoryKV()));
    const word = screen.queryByText("כלב") ? "dog" : "cat";
    type(word[0] + word[2]);
    expect((keyboard() as HTMLInputElement).value).toBe(word[0] + word[2]);
    type(word);
    expect(screen.getByText("מצוין!")).toBeTruthy();
    // The wrong letter was a Mistake, so the Word isn't a clean answer.
    await waitFor(() => expect(progressWrites).toMatchObject([{ word, correctStreak: 0 }]));
  });

  it("Hard still spells with letter tiles", async () => {
    await childAt("hard", "/spelling");
    expect(tiles()).not.toBeNull();
    expect(keyboard()).toBeNull();
  });

  it("the Mock Test keeps its letter tiles at Expert", async () => {
    await childAt("expert", "/mock-test");
    expect(tiles()).not.toBeNull();
    expect(keyboard()).toBeNull();
  });
});

const cards = () => within(screen.getByRole("group", { name: "קלפים" })).getAllByRole("button");
const faceDown = (c: HTMLElement) => textOf(c) === "❓";
const pickers = () => screen.getAllByRole("button", { name: /זוגות$/ }).map((b) => b.textContent);
const lettersOf = (text: string) => text.replace(/[^A-Za-z ]/g, "").trim();
/** Turns over cards `i` and `j`, as a Child would, and returns what they showed; a pair stays face up, any other two turn back. */
function turn(i: number, j: number) {
  let shown: string[] = [];
  afterDelay(1000, () => {
    fireEvent.click(cards()[i]);
    fireEvent.click(cards()[j]);
    shown = [textOf(cards()[i]), textOf(cards()[j])];
  });
  return shown;
}
/** What every card shows, turned over two at a time. */
function revealAll() {
  const seen: string[] = [];
  for (let i = 0; i < cards().length; i += 2) seen.push(...turn(i, i + 1));
  return seen;
}

describe("Memory pairs English Words with their Hebrew", () => {
  afterEach(() => { cleanup(); localStorage.clear(); progressWrites = []; vi.restoreAllMocks(); });

  it("on All Words at Easy shows no medium or hard Word", () => {
    guestAt("easy", "/memory");
    fireEvent.click(screen.getByRole("button", { name: "13 זוגות" }));
    expect(cards()).toHaveLength(26);
    const english = revealAll().map(lettersOf);
    expect(above("easy").filter((w) => english.includes(w.english))).toEqual([]);
  });

  it("on an Active List plays every Word at Easy, with the picker capped by its Word count", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Dog", "Elephant"]);
    await joinedDevice(kv, childCode, "/memory");
    expect(pickers()).toEqual(["2 זוגות"]);
    expect(revealAll().map(lettersOf)).toContain("Elephant");
  });

  it("an English card pairs only with its Hebrew card, and the game records no progress", async () => {
    // A fixed shuffle deals the first two cards from different pairs; with only 2 pairs, a deal where they paired leaves nothing to miss.
    vi.spyOn(Math, "random").mockReturnValue(0);
    await childAt("easy", "/memory", serverFetch(memoryKV()));
    const partner: Record<string, string> = { Dog: "כלב", Cat: "חתול", "כלב": "Dog", "חתול": "Cat" };
    const faces = revealAll().map((f) => lettersOf(f) || f);
    expect(faceDown(cards()[0])).toBe(true);
    const pairOf0 = faces.indexOf(partner[faces[0]]);
    const miss = [1, 2, 3].find((j) => j !== pairOf0)!;

    turn(0, miss);
    expect(faceDown(cards()[0]) && faceDown(cards()[miss])).toBe(true);
    turn(0, pairOf0);
    expect(faceDown(cards()[0]) || faceDown(cards()[pairOf0])).toBe(false);
    expect(progressWrites).toEqual([]);
    expect(screen.queryByRole("button", { name: /^🔁 מילים מאתגרות/ })).toBeNull();
  });

  it("restarting while a matched pair is being checked starts a clean game that ends only when every pair is matched", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // the same deal every game, so a pair's cards stay put across the restart
    await childAt("easy", "/memory", serverFetch(memoryKV()));
    const partner: Record<string, string> = { Dog: "כלב", Cat: "חתול", "כלב": "Dog", "חתול": "Cat" };
    const faces = revealAll().map((f) => lettersOf(f) || f);
    const pairOf = (i: number) => faces.indexOf(partner[faces[i]]);
    const counter = () => screen.getByText((_, el) => el?.getAttribute("dir") === "ltr" && /^\d+ \/ \d+$/.test(el.textContent!)).textContent;
    const won = () => screen.queryByRole("button", { name: /שחקו שוב/ });

    afterDelay(1000, () => {
      fireEvent.click(cards()[0]);
      fireEvent.click(cards()[pairOf(0)]);
      fireEvent.click(screen.getByRole("button", { name: /התחל מחדש/ }));
    });
    expect(counter()).toBe("0 / 2");
    expect(screen.getByText(/מהלכים:/).textContent).toBe("מהלכים: 0");
    expect(cards().every(faceDown)).toBe(true);

    const secondPair = [1, 2, 3].find((j) => j !== pairOf(0))!;
    turn(0, pairOf(0));
    expect(counter()).toBe("1 / 2");
    expect(won()).toBeNull();
    turn(secondPair, pairOf(secondPair));
    expect(counter()).toBe("2 / 2");
    expect(won()).not.toBeNull();
  });

  it.each([["easy", true], ["medium", true], ["hard", false], ["expert", false]])("at %s, the English card shows its emoji: %s", async (level, emoji) => {
    await childAt(level as string, "/memory");
    const dog = revealAll().find((text) => lettersOf(text) === "Dog")!;
    expect(dog.includes("🐕")).toBe(emoji);
  });
});

/** Adds a Child through the API, as a Parent Device would. */
async function addChild(kv: KV, parentCode: string, nickname: string) {
  const res = await callApi(kv)("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname, emoji: "🦊" }) });
  expect(res.status).toBe(201);
}

/** Opens a Play Device joined with `code` on Vocabulary, answering "who's playing?" with `nickname`. */
async function joinAs(kv: KV, code: string, nickname: string) {
  openDevice(kv, `/join#${code}`);
  fireEvent.click(within(await screen.findByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: new RegExp(nickname) }));
  await screen.findByText(new RegExp(`שלום ${nickname}`));
  reopenApp(kv, "/vocabulary");
}

const playingButton = () => screen.getByRole("button", { name: /^משחק\/ת עכשיו/ });

/** Switches the Playing Child through the nav bar's picker. */
async function switchTo(nickname: string) {
  // The button is disabled until a read lists more than one Child.
  await waitFor(() => expect((playingButton() as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(playingButton());
  fireEvent.click(within(screen.getByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: new RegExp(nickname) }));
  await waitFor(() => expect(playingButton().textContent).toContain(nickname));
}

describe("Difficulty per Child", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("each Child on a Play Device keeps their own Difficulty, and a new Child plays at Easy", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await addChild(kv, parentCode, "John");
    await joinAs(kv, childCode, "Jane");
    setLevel("hard");
    expect(level()).toBe("קשה");

    await switchTo("John");
    expect(level()).toBe("קל");
    setLevel("medium");
    await switchTo("Jane");
    expect(level()).toBe("קשה");

    reopenApp(kv, "/vocabulary");
    expect(level()).toBe("קשה");
    await switchTo("John");
    expect(level()).toBe("בינוני");
  });

  it("a Play Device saved by the single-Child app keeps its Difficulty for its Child, and a Child added later plays at Easy", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    const family = await (await callApi(kv)("GET", "/api/family", { code: parentCode })).json() as { children: { child: object }[] };
    // What the app before several Children kept on a Play Device.
    cleanup();
    localStorage.clear();
    localStorage.setItem("family-device", JSON.stringify({
      code: childCode,
      shareCodes: {},
      state: { role: "child", child: { ...family.children[0].child, activeListId: null, listLocked: false }, lists: [], wordBank: { added: {}, edits: {} }, progress: {}, mockTests: {} },
    }));
    localStorage.setItem("difficulty-level", "hard");
    await addChild(kv, parentCode, "John");

    reopenApp(kv, "/vocabulary");
    await screen.findByRole("button", { name: /^משחק\/ת עכשיו: Jane/ });
    expect(level()).toBe("קשה");
    await switchTo("John");
    expect(level()).toBe("קל");
    await switchTo("Jane");
    expect(level()).toBe("קשה");
  });

  it("a Guest Device keeps its one Difficulty", () => {
    openDevice(memoryKV(), "/vocabulary");
    setLevel("expert");
    reopenApp(memoryKV(), "/match");
    expect(level()).toBe("מומחה");
  });
});

/** The Letters card for `upper`: the grid's button whose text starts with it. */
const letterCard = (upper: string) => screen.getAllByRole("button").find((b) => b.textContent!.startsWith(upper) && b.closest(".grid"))!;

describe("Letters at each Difficulty", () => {
  let speech: FakeSpeech;
  afterEach(() => { cleanup(); localStorage.clear(); removeFakeSpeech(); });

  it.each([["easy", true], ["medium", false], ["hard", false], ["expert", false]])("at %s, the card shows its word: %s", (level, word) => {
    guestAt(level as string, "/letters");
    expect(letterCard("J").textContent!.includes("Juice")).toBe(word);
  });

  it.each([["easy", ["j", "Juice"]], ["hard", ["j", "Juice"]], ["expert", ["j"]]])("at %s, opening the card and Listen speak %j", (level, said) => {
    speech = installFakeSpeech();
    // The word follows the letter once it ends, as a real voice would announce.
    speech.speak = (u) => { speech.spoken.push({ text: u.text, lang: u.lang, voice: u.voice }); u.onend?.(new Event("end") as SpeechSynthesisEvent); };
    guestAt(level as string, "/letters");
    afterDelay(1000, () => fireEvent.click(letterCard("J")));
    // Opening the card says the same as Listen.
    expect(speech.texts()).toEqual(said);
    speech.spoken = [];
    afterDelay(1000, () => fireEvent.click(screen.getByRole("button", { name: /השמעה/ })));
    expect(speech.texts()).toEqual(said);
    expect(shown("Juice")).toBe(said.length > 1);
  });
});

describe("Vocabulary at Expert", () => {
  afterEach(() => { cleanup(); localStorage.clear(); removeFakeSpeech(); });

  it("shows only the English Word on the card, and its Clue and Hebrew once turned", async () => {
    await childAt("expert", "/vocabulary");
    const dog = screen.getByRole("button", { name: "Dog" });
    expect(dog.textContent).toBe("Dog");
    fireEvent.click(dog);
    expect(textOf(dog)).toContain("🐕");
    expect(dog.textContent).toContain("כלב");
  });

  it("a turned card's Listen button sits beside the card, not in it, and says the Word without turning the card back", async () => {
    const speech = installFakeSpeech();
    await childAt("expert", "/vocabulary");
    const dog = screen.getByRole("button", { name: "Dog" });
    fireEvent.click(dog);
    expect(within(dog).queryByRole("button")).toBeNull();
    speech.spoken = [];
    fireEvent.click(screen.getByRole("button", { name: /השמעה/ }));
    expect(speech.texts()).toEqual(["Dog"]);
    expect(dog.textContent).toContain("כלב");
  });
});
