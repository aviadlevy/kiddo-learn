import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import { vocabularyWords } from "./data/learningData";
import { LINES } from "./guide/lines";
import { REACT_MS } from "./guide/style";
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
    expect(speech.played).toEqual(["round-end"]);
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
    expect(speech.played).toEqual([]);
  });

  it("leaving a round silences Pandi's line still waiting for device speech to finish", async () => {
    await guestMathRound();
    speech.speaking = true;
    vi.useFakeTimers();
    try {
      playMathRound();
      expect(moment()).toBeTruthy();
      fireEvent.click(screen.getByRole("link", { name: /חזרה לחשבון/ }));
      speech.speaking = false;
      act(() => { vi.advanceTimersByTime(1000); });
      expect(speech.played).not.toContain("round-end");
    } finally {
      vi.useRealTimers();
    }
  });

  it("ends a Mock Test over its score", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/english");
    await takeMockTest(kv, ["Cat"]);
    expect(moment()).toBeTruthy();
    expect(screen.getByRole("status", { name: "תוצאת מבחן תרגול" }).textContent).toContain("1/2");
  });

  it("in Spelling, a right Word makes Pandi cheer in place, silently; a wrong one keeps its answer, and he tilts", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/spelling");
    setLevel("hard");
    const spoken = speech.texts().length;
    afterDelay(REACT_MS, () => {
      for (const letter of askedWord()) fireEvent.click(tile(letter));
      expect(moment()).toBeNull();
      expect(screen.getByText(LINES.cheer.text)).toBeTruthy();
    });
    expect(screen.queryByText(LINES.cheer.text)).toBeNull();
    // Only the Word itself is said: his cheer is silent here.
    expect(speech.texts().slice(spoken)).toHaveLength(1);
    expect(speech.played).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /מילה הבאה/ }));

    const word = askedWord();
    for (const letter of [...word].reverse()) fireEvent.click(tile(letter));
    expect(moment()).toBeNull();
    expect(screen.getByText(word)).toBeTruthy();
    expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
  });

  it("in Spelling, a right Word that earns a Sticker gets the full moment holding the reveal", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await callApi(kv)("PUT", "/api/family/activity", { code: childCode, body: JSON.stringify({ deviceId: "other-phone", date: "2026-11-08", levels: {}, rounds: {}, mistakes: {}, correctTotal: 24 }) });
    await joinedDevice(countingFetch(kv), childCode, "/spelling");
    setLevel("hard");
    const word = askedWord();
    // The Word is still being said when the moment opens: Pandi waits for it instead of cutting it off.
    speech.speaking = true;
    vi.useFakeTimers();
    try {
      for (const letter of word) fireEvent.click(tile(letter));
      expect(screen.getAllByRole("dialog").map((d) => d.getAttribute("aria-label"))).toEqual(["מדבקה חדשה"]);
      expect(speech.texts().slice(-1)[0].toUpperCase()).toBe(word);
      act(() => { vi.advanceTimersByTime(1000); });
      expect(speech.played).toEqual([]);
      speech.speaking = false;
      act(() => { vi.advanceTimersByTime(100); });
      expect(speech.played).toEqual(["round-end-sticker"]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Pandi tilting at a wrong answer", () => {
  it("a wrong Match pair makes him tilt for 2.5s without a word of his, and the Word is still said", () => {
    openDevice(memoryKV(), "/match");
    const english = englishButtons()[0].textContent!;
    afterDelay(REACT_MS, () => {
      fireEvent.click(englishButtons()[0]);
      fireEvent.click(hebrewButtons().find((b) => b.textContent !== hebrewOf(english))!);
      expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
      expect(speech.texts()).toEqual([english, english]);
    });
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();
  });

  it("a wrong Math try makes him tilt without speech, but not the try that reveals the answer", async () => {
    await guestMathRound();
    const before = speech.texts().length;
    const wrong = rightMathAnswer() + 1;
    afterDelay(REACT_MS, () => {
      mathAnswer(wrong);
      expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
      expect(speech.texts()).toHaveLength(before);
    });
    mathAnswer(wrong);
    expect(screen.getByText("התשובה הנכונה:")).toBeTruthy();
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();
  });

  it("a replayed Math round opens without a reaction left from the round before", async () => {
    await guestMathRound();
    playMathRound(1);
    fireEvent.click(within(moment()!).getByRole("button", { name: /המשך/ }));
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();
  });

  it("a right Spelling Word right after a wrong letter shows only the cheer, never both", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/spelling");
    setLevel("easy");
    const word = askedWord();
    fireEvent.click(tile(word[1]));
    expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
    for (const letter of word) fireEvent.click(tile(letter));
    expect(screen.getByText(LINES.cheer.text)).toBeTruthy();
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();
  });

  it("with help, each wrong letter makes him tilt; without help, a wrong letter gives nothing away", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/spelling");
    setLevel("easy");
    afterDelay(REACT_MS, () => {
      fireEvent.click(tile(askedWord()[1]));
      expect(screen.getByText(LINES.wrong.text)).toBeTruthy();
    });
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();

    setLevel("hard");
    fireEvent.click(tile(askedWord()[1]));
    expect(screen.queryByText(LINES.wrong.text)).toBeNull();
  });
});
