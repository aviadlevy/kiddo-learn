import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { afterDelay, countingFetch, familyWithList, joinedDevice, openDevice, setLevel } from "./test/familyApp";
import { vocabularyWords, getCategoryLabel } from "@/data/learningData";
import type { Level } from "@/family/rules";
import { installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "./test/fakeSpeech";

let speech: FakeSpeech;
beforeEach(() => { speech = installFakeSpeech(); });
afterEach(() => { cleanup(); localStorage.clear(); removeFakeSpeech(); });

const categoryOf = (english: string) => vocabularyWords.find((w) => w.english === english)!.category;
const hebrewOf = (english: string) => vocabularyWords.find((w) => w.english === english)!.hebrew;
/** The English Words the round shows. */
const englishButtons = () => within(screen.getByRole("group", { name: "אנגלית" })).getAllByRole("button");
const englishShown = () => englishButtons().map((b) => b.textContent!);
const hebrewButtons = () => within(screen.getByRole("group", { name: "עברית" })).getAllByRole("button");
const shownAnswers = () => hebrewButtons().filter((b) => b.getAttribute("data-answer") === "shown").map((b) => b.textContent);
/** Pairs an English Word (the first, by default) with a wrong Hebrew; returns that Word. */
function pairWrong(english = englishButtons()[0].textContent!) {
  fireEvent.click(englishButtons().find((b) => b.textContent === english)!);
  fireEvent.click(hebrewButtons().find((b) => b.textContent !== hebrewOf(english))!);
  return english;
}
function pickCategory(category: string) {
  if (!screen.queryByRole("button", { name: getCategoryLabel(category) })) fireEvent.click(screen.getByRole("button", { name: "קטגוריה" }));
  fireEvent.click(screen.getByRole("button", { name: getCategoryLabel(category) }));
}

describe("Match", () => {
  it("plays the picked category right away", () => {
    openDevice(countingFetch(memoryKV()), "/match");
    for (const category of ["Animals", "Colors", "Food"]) {
      pickCategory(category);
      expect(englishShown().every((w) => categoryOf(w) === category), `${category}: ${englishShown()}`).toBe(true);
    }
  });

  it("offers only categories with at least 2 Words", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Red"]);
    await joinedDevice(countingFetch(kv), childCode, "/match");
    pickCategory("Animals");
    expect(screen.queryByRole("button", { name: getCategoryLabel("Colors") })).toBeNull();
  });

  it.each([
    ["restart", () => fireEvent.click(screen.getByRole("button", { name: /התחל מחדש/ }))],
    ["category pick", () => pickCategory("Animals")],
  ])("a %s during a wrong pair's check keeps the next selection", (_, newRound) => {
    openDevice(countingFetch(memoryKV()), "/match");
    // On hard the check unpicks the English, so a check leaking into the next round would unpick its selection.
    setLevel("hard");
    const first = englishButtons()[0].textContent!;
    const wrong = within(screen.getByRole("group", { name: "עברית" })).getAllByRole("button").find((b) => b.textContent !== hebrewOf(first))!;
    afterDelay(1000, () => {
      fireEvent.click(englishButtons()[0]);
      fireEvent.click(wrong);
      newRound();
      fireEvent.click(englishButtons()[1]);
    });
    expect(englishButtons()[1].getAttribute("aria-pressed")).toBe("true");
  });

  it("tapping a Hebrew word first says to start from the English word", () => {
    openDevice(countingFetch(memoryKV()), "/match");
    fireEvent.click(within(screen.getByRole("group", { name: "עברית" })).getAllByRole("button")[0]);
    expect(screen.getByRole("status", { name: "קודם באנגלית" }).textContent).toMatch(/קודם בוחרים מילה באנגלית/);
    // Picking an English word takes the hint away.
    fireEvent.click(englishButtons()[0]);
    expect(screen.queryByRole("status", { name: "קודם באנגלית" })).toBeNull();
  });

  describe("a wrong pair teaches, by Difficulty", () => {
    const at = (level: Level) => { openDevice(countingFetch(memoryKV()), "/match"); setLevel(level); };
    const timesSaid = (english: string) => speech.texts().filter((t) => t === english).length;

    it.each([["easy", 2], ["medium", 2], ["hard", 2], ["expert", 1]] as const)("on %s, the Word is said %i times (its tap, then the wrong pair)", (level, times) => {
      at(level);
      const english = pairWrong();
      expect(timesSaid(english)).toBe(times);
    });

    it("on easy, the first wrong pair highlights the answer for a while, with the English still picked", () => {
      at("easy");
      vi.useFakeTimers();
      try {
        const english = pairWrong();
        act(() => { vi.advanceTimersByTime(1000); });
        expect(shownAnswers()).toEqual([hebrewOf(english)]);
        expect(englishButtons()[0].getAttribute("aria-pressed")).toBe("true");
        // Tapping the Word again says it again, and keeps it picked.
        fireEvent.click(englishButtons()[0]);
        expect(englishButtons()[0].getAttribute("aria-pressed")).toBe("true");
        expect(speech.texts().filter((t) => t === english)).toHaveLength(3);
        act(() => { vi.advanceTimersByTime(600); });
        expect(shownAnswers()).toEqual([]);
        // The Child makes the match.
        fireEvent.click(hebrewButtons().find((b) => b.textContent === hebrewOf(english))!);
        expect(englishButtons()[0].querySelector("svg")).not.toBeNull();
      } finally {
        vi.useRealTimers();
      }
    });

    it("on medium, only the second wrong pair on a Word shows its answer", () => {
      at("medium");
      afterDelay(1000, () => { pairWrong(); });
      expect(shownAnswers()).toEqual([]);
      expect(englishButtons()[0].getAttribute("aria-pressed")).toBe("false");
      afterDelay(1000, () => { pairWrong(); });
      expect(shownAnswers()).toEqual([hebrewOf(englishButtons()[0].textContent!)]);
    });

    it.each(["hard", "expert"] as const)("on %s, the answer is never shown", (level) => {
      at(level);
      afterDelay(1000, () => { pairWrong(); });
      afterDelay(1000, () => { pairWrong(); });
      expect(shownAnswers()).toEqual([]);
      expect(englishButtons()[0].getAttribute("aria-pressed")).toBe("false");
    });

    it("on medium, a new round starts the Mistakes count over", async () => {
      const kv = memoryKV();
      const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
      await joinedDevice(countingFetch(kv), childCode, "/match");
      setLevel("medium");
      // Both Words play every round, so Dog is in the next one too.
      afterDelay(1000, () => { pairWrong("Dog"); });
      fireEvent.click(screen.getByRole("button", { name: /התחל מחדש/ }));
      afterDelay(1000, () => { pairWrong("Dog"); });
      expect(shownAnswers()).toEqual([]);
    });
  });
});
