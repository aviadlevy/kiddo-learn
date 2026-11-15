import { describe, it, expect } from "vitest";
import { topicById } from "./catalogue";
import { isCorrect, type ChoiceExercise } from "./exercise";
import { hourAt, sayHour } from "./clock";
import { draw } from "@/test/seededRandom";

describe("What time is it?", () => {
  const exercises = draw(topicById("what-time")!.generate) as ChoiceExercise[];

  it("shows a whole hour 1-12 with three distinct times to choose, the right one among them", () => {
    for (const e of exercises) {
      expect(e.clock).toBeGreaterThanOrEqual(1);
      expect(e.clock).toBeLessThanOrEqual(12);
      expect(e.answer).toBe(`${e.clock}:00`);
      expect(e.choices).toHaveLength(3);
      expect(new Set(e.choices).size).toBe(3);
      expect(e.choices).toContain(e.answer);
      for (const c of e.choices) expect(c).toMatch(/^([1-9]|1[0-2]):00$/);
      expect(e.spoken).toBe("מה השעה?");
    }
    expect(new Set(exercises.map((e) => e.clock)).size).toBe(12);
    // The right answer is not always in the same place.
    expect(new Set(exercises.map((e) => e.choices.indexOf(e.answer))).size).toBe(3);
  });

  it("checks a choice", () => {
    const e = exercises[0];
    expect(isCorrect(e, e.answer)).toBe(true);
    expect(isCorrect(e, e.choices.find((c) => c !== e.answer)!)).toBe(false);
  });
});

describe("The clock", () => {
  it("says each hour in Hebrew", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(sayHour)).toEqual([
      "אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע", "עשר", "אחת עשרה", "שתים עשרה",
    ]);
  });

  it("snaps a point around the centre to the nearest whole hour (y grows downwards)", () => {
    expect(hourAt(0, -10)).toBe(12);
    expect(hourAt(10, 0)).toBe(3);
    expect(hourAt(0, 10)).toBe(6);
    expect(hourAt(-10, 0)).toBe(9);
    expect(hourAt(10, -9)).toBe(2); // ~48° from 12, nearer 2 (60°) than 1 (30°)
    expect(hourAt(-1, -10)).toBe(12);
  });
});
