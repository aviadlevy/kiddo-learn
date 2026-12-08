import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { vocabularyWords } from "./data/learningData";
import { LINES } from "./guide/lines";
import { PEEK_MS } from "./guide/WrongPeek";
import { afterDelay, countingFetch, familyWithList, joinedDevice, mathAnswer, openDevice, playMathRound, rightMathAnswer, setLevel, takeMockTest, tile } from "./test/familyApp";
import { APPLE_ENGLISH, APPLE_HEBREW, installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "./test/fakeSpeech";

let speech: FakeSpeech;
beforeEach(() => {
  speech = installFakeSpeech();
  speech.voices = [APPLE_ENGLISH, APPLE_HEBREW];
});
afterEach(() => { cleanup(); localStorage.clear(); removeFakeSpeech(); });

const moment = () => screen.queryByRole("dialog", { name: "סוף סבב" });
/** The shown Spelling Word, of Dog and Cat, in capitals. */
const askedWord = () => (screen.queryByText("כלב") ? "DOG" : "CAT");
const ROUND_END = LINES["round-end"].text;

const englishButtons = () => within(screen.getByRole("group", { name: "אנגלית" })).getAllByRole("button");
const hebrewButtons = () => within(screen.getByRole("group", { name: "עברית" })).getAllByRole("button");
const hebrewOf = (english: string) => vocabularyWords.find((w) => w.english === english)!.hebrew;
function matchRound() {
  for (const word of englishButtons().map((b) => b.textContent!)) {
    fireEvent.click(englishButtons().find((b) => b.textContent === word)!);
    fireEvent.click(hebrewButtons().find((b) => b.textContent === hebrewOf(word))!);
  }
}

/** A Guest Device in a Grade 1 Math round. */
async function guestMathRound() {
  openDevice(memoryKV(), "/math");
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: "א׳" }));
  fireEvent.click(await screen.findByRole("link", { name: /חיבור וחיסור עד 10/ }));
}

describe("The end-of-round moment", () => {
  it("ends a Match round: Pandi says his line once, and המשך closes it onto the round-complete card", () => {
    openDevice(memoryKV(), "/match");
    matchRound();
    expect(moment()!.textContent).toContain(ROUND_END);
    expect(speech.texts().filter((t) => t === ROUND_END)).toHaveLength(1);
    fireEvent.click(within(moment()!).getByRole("button", { name: /המשך/ }));
    expect(moment()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /סיבוב הבא/ }));
    matchRound();
    expect(moment()).toBeTruthy();
  });

  it("ends a Math round, silent when Math is muted", async () => {
    await guestMathRound();
    fireEvent.click(screen.getByRole("switch", { name: "השתקת ההקראה" }));
    playMathRound();
    expect(moment()).toBeTruthy();
    expect(speech.texts()).not.toContain(ROUND_END);
  });

  it("ends a Mock Test over its score", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/english");
    await takeMockTest(kv, ["Cat"]);
    expect(moment()).toBeTruthy();
    expect(screen.getByRole("status", { name: "תוצאת מבחן תרגול" }).textContent).toContain("1/2");
  });

  it("ends a correctly spelled Word; a wrongly spelled one keeps its answer, and Pandi peeks instead", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/spelling");
    setLevel("hard");
    for (const letter of askedWord()) fireEvent.click(tile(letter));
    expect(moment()).toBeTruthy();
    fireEvent.click(within(moment()!).getByRole("button", { name: /המשך/ }));
    fireEvent.click(screen.getByRole("button", { name: /מילה הבאה/ }));

    const word = askedWord();
    for (const letter of [...word].reverse()) fireEvent.click(tile(letter));
    expect(moment()).toBeNull();
    expect(screen.getByText(word)).toBeTruthy();
    expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
  });
});

describe("The wrong-answer peek", () => {
  it("a wrong Match pair peeks for 2.5s without a word of Pandi's, and the Word is still said", () => {
    openDevice(memoryKV(), "/match");
    const english = englishButtons()[0].textContent!;
    afterDelay(PEEK_MS, () => {
      fireEvent.click(englishButtons()[0]);
      fireEvent.click(hebrewButtons().find((b) => b.textContent !== hebrewOf(english))!);
      expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
      expect(speech.texts()).toEqual([english, english]);
    });
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();
  });

  it("a wrong Math try peeks without speech", async () => {
    await guestMathRound();
    const before = speech.texts().length;
    mathAnswer(rightMathAnswer() + 1);
    expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
    expect(speech.texts()).toHaveLength(before);
  });

  it("with help, each wrong letter peeks; without help, a wrong letter gives nothing away", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/spelling");
    setLevel("easy");
    afterDelay(PEEK_MS, () => {
      fireEvent.click(tile(askedWord()[1]));
      expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
    });
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();

    setLevel("hard");
    fireEvent.click(tile(askedWord()[1]));
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();
  });
});
