import { describe, it, expect } from "vitest";
import { topicById } from "./catalogue";
import { isCorrect, type ChoiceExercise } from "./exercise";
import { addMinutes, dragMinute, handAngles, hourAt, minuteAt, sayHour, sayTime } from "./clock";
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

describe("Times every five minutes", () => {
  const at = (minute: number) => sayTime({ hour: 3, minute });

  it("says each five minutes past three in everyday Hebrew", () => {
    expect([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(at)).toEqual([
      "שלוש", "שלוש וחמישה", "שלוש ועשרה", "שלוש ורבע", "שלוש ועשרים", "שלוש ועשרים וחמישה", "שלוש וחצי",
      "עשרים וחמישה לארבע", "עשרים לארבע", "רבע לארבע", "עשרה לארבע", "חמישה לארבע",
    ]);
  });

  it("counts down to one after twelve", () => {
    expect(sayTime({ hour: 12, minute: 45 })).toBe("רבע לאחת");
    expect(sayTime({ hour: 11, minute: 55 })).toBe("חמישה לשתים עשרה");
  });

  it("snaps a point to the nearest five minutes", () => {
    expect(minuteAt(0, -10)).toBe(0);
    expect(minuteAt(10, 0)).toBe(15);
    expect(minuteAt(0, 10)).toBe(30);
    expect(minuteAt(-10, 0)).toBe(45);
    expect(minuteAt(10, -9)).toBe(10);
    expect(minuteAt(-1, -10)).toBe(0);
  });

  it("puts the short hand between the hours as the minutes pass", () => {
    expect(handAngles({ hour: 3, minute: 0 })).toEqual({ hour: 90, minute: 0 });
    expect(handAngles({ hour: 3, minute: 30 })).toEqual({ hour: 105, minute: 180 });
    expect(handAngles({ hour: 12, minute: 45 })).toEqual({ hour: 22.5, minute: 270 });
  });

  it("dragging the long hand past 12 moves the hour on or back", () => {
    expect(dragMinute({ hour: 3, minute: 20 }, 35)).toEqual({ hour: 3, minute: 35 });
    expect(dragMinute({ hour: 3, minute: 55 }, 5)).toEqual({ hour: 4, minute: 5 });
    expect(dragMinute({ hour: 3, minute: 0 }, 55)).toEqual({ hour: 2, minute: 55 });
    expect(dragMinute({ hour: 12, minute: 50 }, 0)).toEqual({ hour: 1, minute: 0 });
    expect(dragMinute({ hour: 1, minute: 5 }, 50)).toEqual({ hour: 12, minute: 50 });
  });

  it("adds minutes around the clock", () => {
    expect(addMinutes({ hour: 12, minute: 55 }, 5)).toEqual({ hour: 1, minute: 0 });
    expect(addMinutes({ hour: 1, minute: 0 }, -5)).toEqual({ hour: 12, minute: 55 });
    expect(addMinutes({ hour: 3, minute: 5 }, 60)).toEqual({ hour: 4, minute: 5 });
    expect(addMinutes({ hour: 12, minute: 5 }, -60)).toEqual({ hour: 11, minute: 5 });
  });
});
