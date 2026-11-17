import { describe, it, expect } from "vitest";
import { addRows, changeRow, reviewSave, shownRows } from "./lib/reviewRows";
import { ENGLISH_ONLY } from "./family/rules";

const bank = [{ english: "Dog", hebrew: "כלב", emoji: "🐶", category: "Animals" }];

describe("the review rows", () => {
  it("fixing a row's English onto a Word another row already is merges the two into one ticked row", () => {
    const rows = addRows([], [{ english: "Dgo", hebrew: "", ticked: true }, { english: "dog", hebrew: "", ticked: false }], bank);
    const typo = shownRows(rows, bank).find((r) => r.english === "Dgo")!;
    const shown = shownRows(changeRow(rows, typo, { english: "DOG" }, bank), bank);

    expect(shown.filter((r) => r.english.toLowerCase() === "dog")).toEqual([expect.objectContaining({ ticked: true, hebrew: "כלב", inBank: true })]);
    expect(reviewSave(shown, bank)).toEqual({ words: ["dog"], newWords: [], editedWords: [] });
  });

  it("a new Word from a typed or photo line starts with a capital letter, like the built-in Words", () => {
    const shown = shownRows(addRows([], [{ english: "pencil case", hebrew: "קלמר", ticked: true }, { english: "dog", hebrew: "", ticked: true }], bank), bank);
    expect(shown.filter((r) => r.ticked).map((r) => r.english)).toEqual(["Pencil case", "Dog"]);
  });

  it("can't save a ticked row with no English", () => {
    const shown = shownRows(addRows([], [{ english: "", hebrew: "מחדד", ticked: true }], bank), bank);
    expect(reviewSave(shown, bank)).toEqual({ problem: expect.stringContaining("אנגלית") });
  });

  it.each(["כלב", "🐶", "R2D2"])("can't save a ticked row whose English (%s) isn't English letters", (english) => {
    const shown = shownRows(addRows([], [{ english, hebrew: "כלב", ticked: true }], bank), bank);
    expect(reviewSave(shown, bank)).toEqual({ problem: `"${english}": ${ENGLISH_ONLY}` });
  });
});
