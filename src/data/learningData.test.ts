import { describe, it, expect } from "vitest";
import { vocabularyWords, categoryLabels, readingSentences, letters } from "./learningData";

describe("learning data", () => {
  it("has no duplicate vocabulary words (games key on the English word)", () => {
    const seen = vocabularyWords.map((w) => w.english.toLowerCase());
    const dupes = seen.filter((w, i) => seen.indexOf(w) !== i);
    expect(dupes).toEqual([]);
  });

  it("gives every word Hebrew, an emoji (unless none fits) and a known category", () => {
    // No emoji depicts these; their Clue shows the Hebrew instead.
    const noEmojiFits = ["Eraser", "Table"];
    for (const w of vocabularyWords) {
      expect(w.hebrew, w.english).toBeTruthy();
      expect(Boolean(w.emoji), w.english).toBe(!noEmojiFits.includes(w.english));
      expect(categoryLabels[w.category], `${w.english}: ${w.category}`).toBeTruthy();
    }
  });

  it("has a letter for A-Z, each word starting with its letter", () => {
    expect(letters.map((l) => l.upper).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
    for (const l of letters) expect(l.word[0].toUpperCase()).toBe(l.upper);
  });

  it("has each reading answer among its options and a blank in the sentence", () => {
    for (const s of readingSentences) {
      expect(s.options, s.sentence).toContain(s.missingWord);
      expect(s.sentence).toContain("___");
    }
  });

  it("authors 5 distinct distractors per reading sentence, enough for hard's 6 options", () => {
    for (const s of readingSentences) {
      expect(new Set(s.options.filter((o) => o !== s.missingWord)).size, s.sentence).toBe(5);
    }
  });
});
