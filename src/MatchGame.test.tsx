import { describe, it, expect, afterEach } from "vitest";
import { cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { countingFetch, familyWithList, joinedDevice, openDevice } from "./test/familyApp";
import { vocabularyWords, getCategoryLabel } from "@/data/learningData";

afterEach(() => { cleanup(); localStorage.clear(); });

const categoryOf = (english: string) => vocabularyWords.find((w) => w.english === english)!.category;
/** The English Words the round shows. */
const englishShown = () => within(screen.getByRole("group", { name: "English" })).getAllByRole("button").map((b) => b.textContent!);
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

  it("tapping a Hebrew word first says to start from the English word", () => {
    openDevice(countingFetch(memoryKV()), "/match");
    fireEvent.click(within(screen.getByRole("group", { name: "עברית" })).getAllByRole("button")[0]);
    expect(screen.getByRole("status", { name: "קודם באנגלית" }).textContent).toMatch(/קודם בוחרים מילה באנגלית/);
    // Picking an English word takes the hint away.
    fireEvent.click(within(screen.getByRole("group", { name: "English" })).getAllByRole("button")[0]);
    expect(screen.queryByRole("status", { name: "קודם באנגלית" })).toBeNull();
  });
});
