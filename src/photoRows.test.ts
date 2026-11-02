import { describe, it, expect } from "vitest";
import { photoRows, type OcrWord } from "./lib/photoRows";
import { vocabularyWords } from "./data/learningData";
import worksheet from "../test-fixtures/worksheet-classroom-objects.ocr.json";

const bank = vocabularyWords;
const pairs = (rows: ReturnType<typeof photoRows>) => rows.filter((r) => r.ticked).map((r) => [r.english, r.hebrew]);

describe("Photo reading: the worksheet photo", () => {
  const rows = photoRows([worksheet as OcrWord[]], bank);

  it("pairs each English Word with the Hebrew on its row, ticked", () => {
    expect(pairs(rows)).toEqual(expect.arrayContaining([
      ["Book", "ספר"], ["Door", "דלת"], ["box", "קופסא"], ["pencil case", "קלמר"], ["picture", "תמונה"],
    ]));
  });

  it("fills rows the Word Bank knows from the Word Bank, finding misread English by the Hebrew", () => {
    expect(pairs(rows)).toEqual(expect.arrayContaining([
      ["Sister", "אחות"], ["Chair", "כיסא"], ["Ball", "כדור"], ["Sing", "לשיר"],
    ]));
  });

  it("leaves \"Good luck!\" and misread Hebrew unticked, and drops stray characters", () => {
    expect(rows.filter((r) => !r.ticked).map((r) => r.english)).toEqual(["NINN", "NOD", "Good luck"]);
    expect(rows).toHaveLength(13);
  });

  it("keeps Hebrew it can't pair with English as a row to fix, rather than dropping it", () => {
    expect(rows.filter((r) => !r.english)).toEqual([{ english: "", hebrew: "נס", ticked: true }]);
  });
});

/** A recognised word at column `x` of row `y` (rows 100px apart and 50px tall, words 100px wide). */
const word = (text: string, x: number, y: number, confidence = 95): OcrWord =>
  ({ text, confidence, bbox: { x0: x, y0: y * 100, x1: x + 100, y1: y * 100 + 50 } });

describe("Photo reading: hand-made cases", () => {
  it("joins a phrase split across neighbouring words", () => {
    expect(photoRows([[word("pencil", 0, 1), word("case", 110, 1), word("קלמר", 400, 1)]], [])).toEqual([
      { english: "pencil case", hebrew: "קלמר", ticked: true },
    ]);
  });

  it("drops single characters, digits, low confidence and other scripts", () => {
    expect(photoRows([[word("a", 0, 1), word("12", 0, 2), word("blurry", 0, 3, 40), word("Привет", 0, 4), word("—", 0, 5)]], [])).toEqual([]);
  });

  it("fills a Hebrew-only row's English from the Word Bank, or keeps it as a row to fix with no English", () => {
    expect(photoRows([[word("כדור", 400, 1), word("מחדד", 400, 2)], [word("מחדד", 400, 1)]], bank)).toEqual([
      { english: "Ball", hebrew: "כדור", ticked: true },
      { english: "", hebrew: "מחדד", ticked: true },
    ]);
  });

  it("marks a Word Bank match ticked with the Word Bank's Hebrew, ignoring case", () => {
    expect(photoRows([[word("BOOK", 0, 1)]], bank)).toEqual([{ english: "Book", hebrew: "ספר", ticked: true }]);
  });

  it("snaps a misread English to the nearest Word Bank Word", () => {
    expect(photoRows([[word("teacker", 0, 1), word("מורח", 400, 1)]], bank)).toEqual([{ english: "Teacher", hebrew: "מורה", ticked: true }]);
  });

  it("doesn't snap a new Word to a different Word Bank Word one letter away when its Hebrew disagrees", () => {
    const withoutHorse = bank.filter((w) => w.english !== "Horse");
    expect(photoRows([[word("horse", 0, 1), word("סוס", 400, 1)]], withoutHorse)).toEqual([{ english: "horse", hebrew: "סוס", ticked: true }]);
  });

  it("snaps a Hebrew-only row's misread Hebrew to the nearest Word Bank Word", () => {
    expect(photoRows([[word("תינוס", 400, 1)]], bank)).toEqual([{ english: "Baby", hebrew: "תינוק", ticked: true }]);
  });

  it("doesn't snap a misread equally near two Word Bank Words", () => {
    expect(photoRows([[word("Hoase", 0, 1)]], bank)).toEqual([{ english: "Hoase", hebrew: "", ticked: false }]);
  });

  it("merges a Word that appears in two photos into one row", () => {
    const rows = photoRows([[word("ruler", 0, 1)], [word("Ruler", 0, 3), word("סרגל", 400, 3), word("eraser", 0, 4), word("מחק", 400, 4)]], []);
    expect(rows).toEqual([
      { english: "ruler", hebrew: "סרגל", ticked: true },
      { english: "eraser", hebrew: "מחק", ticked: true },
    ]);
  });
});
