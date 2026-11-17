import { describe, it, expect, afterEach } from "vitest";
import { cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { afterDelay, countingFetch, familyWithList, joinedDevice, openDevice } from "./test/familyApp";
import { vocabularyWords, getCategoryLabel } from "@/data/learningData";

afterEach(() => { cleanup(); localStorage.clear(); });

const categoryOf = (english: string) => vocabularyWords.find((w) => w.english === english)!.category;
const hebrewOf = (english: string) => vocabularyWords.find((w) => w.english === english)!.hebrew;
/** The English Words the round shows. */
const englishButtons = () => within(screen.getByRole("group", { name: "English" })).getAllByRole("button");
const englishShown = () => englishButtons().map((b) => b.textContent!);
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
});
