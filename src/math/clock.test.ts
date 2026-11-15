import { describe, it, expect } from "vitest";
import { topicById } from "./catalogue";
import { isCorrect, type ChoiceExercise, type ClockExercise } from "./exercise";
import { addMinutes, dragHour, dragMinute, formatTime, grabbedHand, handAngles, hourAt, minuteAt, parseTime, sayHour, sayTime } from "./clock";
import { draw } from "@/test/seededRandom";

const FIVE_MINUTES = /^([1-9]|1[0-2]):[0-5][05]$/;
const timeOf = (e: { clock?: { hour: number; minute: number } }) => `${e.clock!.hour}:${String(e.clock!.minute).padStart(2, "0")}`;

/** Three distinct 5-minute times, the right one among them and not always in the same place. */
function expectTimeChoices(exercises: ChoiceExercise[]) {
  for (const e of exercises) {
    expect(e.answer).toMatch(FIVE_MINUTES);
    expect(e.choices).toHaveLength(3);
    expect(new Set(e.choices).size).toBe(3);
    expect(e.choices).toContain(e.answer);
    for (const c of e.choices) expect(c).toMatch(FIVE_MINUTES);
  }
  expect(new Set(exercises.map((e) => e.answer.split(":")[0])).size).toBe(12);
  expect(new Set(exercises.map((e) => e.answer.split(":")[1])).size).toBe(12);
  expect(new Set(exercises.map((e) => e.choices.indexOf(e.answer))).size).toBe(3);
  // Plausible wrong choices: often the same hour with other minutes.
  const sameHour = exercises.filter((e) => e.choices.filter((c) => c.split(":")[0] === e.answer.split(":")[0]).length > 1);
  expect(sameHour.length).toBeGreaterThan(exercises.length / 4);
}

describe("What time is it?", () => {
  const exercises = draw(topicById("what-time")!.generate) as ChoiceExercise[];

  it("shows a clock at a 5-minute time with three distinct times to choose, the right one among them", () => {
    for (const e of exercises) {
      expect(e.answer).toBe(timeOf(e));
      expect(e.spoken).toBe("מה השעה?");
    }
    expectTimeChoices(exercises);
  });

  it("checks a choice", () => {
    const e = exercises[0];
    expect(isCorrect(e, e.answer)).toBe(true);
    expect(isCorrect(e, e.choices.find((c) => c !== e.answer)!)).toBe(false);
  });
});

describe("Set the clock", () => {
  const exercises = draw(topicById("set-clock")!.generate) as ClockExercise[];

  it("shows a 5-minute time in digits and says it in Hebrew", () => {
    for (const e of exercises) {
      expect(e.show).toBe(formatTime(e.answer));
      expect(e.show).toMatch(FIVE_MINUTES);
      expect(e.spoken).toBe(`הזיזו את השעון ל${sayTime(e.answer)}`);
      expect(e.clock).toBeUndefined();
    }
    expect(new Set(exercises.map((e) => e.answer.hour)).size).toBe(12);
    expect(new Set(exercises.map((e) => e.answer.minute)).size).toBe(12);
  });

  it("checks the clock's hands", () => {
    const e = exercises[0];
    expect(isCorrect(e, { ...e.answer })).toBe(true);
    expect(isCorrect(e, { ...e.answer, minute: (e.answer.minute + 5) % 60 })).toBe(false);
    expect(isCorrect(e, { ...e.answer, hour: (e.answer.hour % 12) + 1 })).toBe(false);
  });
});

describe("Match the clock", () => {
  const exercises = draw(topicById("match-clock")!.generate) as ChoiceExercise[];

  it("shows a 5-minute time in digits with three distinct clocks to choose, one right", () => {
    for (const e of exercises) {
      expect(e.show).toBe(e.answer);
      expect(e.clockChoices).toBe(true);
      expect(e.clock).toBeUndefined();
      expect(e.spoken).toBe(`איזה שעון מראה ${sayTime(parseTime(e.answer))}?`);
    }
    expectTimeChoices(exercises);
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

/** A touch `distance` from the centre (clock-face units: the long hand is 70 long, the short 48) at `degrees` clockwise from 12. */
const touch = (degrees: number, distance = 60) => {
  const a = (degrees * Math.PI) / 180;
  return { dx: distance * Math.sin(a), dy: -distance * Math.cos(a), distance };
};

describe("Touching the clock's hands", () => {
  it("dragging the short hand keeps the hour it is drawn at, whatever the minutes (3:45 stays 3:45)", () => {
    for (let hour = 1; hour <= 12; hour++) {
      for (let minute = 0; minute < 60; minute += 5) {
        const time = { hour, minute };
        const { dx, dy } = touch(handAngles(time).hour);
        expect(dragHour(time, dx, dy)).toEqual(time);
      }
    }
    // Pointing at the 5 from 3:45 sets 5:45.
    const { dx, dy } = touch(5 * 30 + 45 / 2);
    expect(dragHour({ hour: 3, minute: 45 }, dx, dy)).toEqual({ hour: 5, minute: 45 });
  });

  it("grabs the hand nearest the touch by angle", () => {
    const threeOClock = { hour: 3, minute: 0 };
    const at3 = touch(90);
    const at12 = touch(0);
    expect(grabbedHand(threeOClock, at3.dx, at3.dy, at3.distance)).toBe("hour");
    expect(grabbedHand(threeOClock, at12.dx, at12.dy, at12.distance)).toBe("minute");
  });

  it("when the hands overlap (12:00, 1:05), grabs the short hand near the centre and the long hand further out", () => {
    for (const time of [{ hour: 12, minute: 0 }, { hour: 1, minute: 5 }]) {
      const { minute: angle } = handAngles(time);
      const near = touch(angle, 35);
      const far = touch(angle, 68);
      expect(grabbedHand(time, near.dx, near.dy, near.distance)).toBe("hour");
      expect(grabbedHand(time, far.dx, far.dy, far.distance)).toBe("minute");
    }
  });
});
