import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { openDevice } from "./test/familyApp";
import { APPLE_HEBREW as HEBREW, installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "./test/fakeSpeech";
import { SETTLE_MS } from "./pages/ClockLesson";

let speech: FakeSpeech;
beforeEach(() => {
  speech = installFakeSpeech();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  removeFakeSpeech();
  vi.useRealTimers();
});

/**
 * Opens the Clock Lesson from the hub. It says the time once the hands rest, so from here the clock is a test clock
 * that moves only when the test moves it (see `rest`).
 */
async function openLesson() {
  fireEvent.click(await screen.findByRole("link", { name: LESSON }));
  vi.useFakeTimers();
}

/** Lets the hands rest long enough for the Clock Lesson to say the time. */
// Round tests (no test clock) speak at once; there is nothing to wait for.
const rest = () => { if (vi.isFakeTimers()) act(() => { vi.advanceTimersByTime(SETTLE_MS); }); };

/** A Guest Device on the Math hub, playing Grade `letter`. */
function guestMathHub(letter: string) {
  openDevice(memoryKV(), "/math");
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: letter }));
}

const LESSON = /^[^א-ת]*השעון/;
const hourHand = () => screen.getByRole("slider", { name: "מחוג השעות" });
const minuteHand = () => screen.getByRole("slider", { name: "מחוג הדקות" });
const shownTime = () => screen.getByRole("status", { name: "Time" }).textContent;
const lastSpoken = () => { rest(); return speech.texts().slice(-1)[0]; };
const press = (hand: HTMLElement, key: string, times = 1) => { for (let i = 0; i < times; i++) fireEvent.keyDown(hand, { key }); };

describe("The Clock Lesson", () => {
  it("is in the learning section of every Grade that plays Grade 1's Topics (1-3), not Grades 4-6", async () => {
    guestMathHub("א׳");
    expect(await screen.findByRole("heading", { name: /למידה/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: LESSON })).toBeTruthy();
    const pick = async (letter: string) => {
      fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: letter }));
      expect((await screen.findByRole("status", { name: "Grade" })).textContent).toBe(`כיתה ${letter}`);
    };
    for (const letter of ["ב׳", "ג׳"]) {
      await pick(letter);
      expect(screen.getByRole("link", { name: LESSON })).toBeTruthy();
    }
    for (const letter of ["ד׳", "ו׳"]) {
      await pick(letter);
      expect(screen.queryByRole("link", { name: LESSON })).toBeNull();
    }
  });

  it("with no Grade picked, the Clock Lesson's address goes back to the hub", async () => {
    openDevice(memoryKV(), "/math/clock");
    expect(await screen.findByRole("radiogroup", { name: "כיתה" })).toBeTruthy();
    expect(window.location.pathname).toBe("/math");
  });

  it("moves the hour hand by whole hours, shows the time and says it in Hebrew", async () => {
    speech.voices = [HEBREW];
    guestMathHub("א׳");
    await openLesson();
    expect(shownTime()).toBe("12:00");

    press(hourHand(), "ArrowRight");
    expect(shownTime()).toBe("1:00");
    expect(hourHand().getAttribute("aria-valuenow")).toBe("1");
    expect(lastSpoken()).toBe("השעה אחת");

    press(hourHand(), "ArrowRight", 2);
    expect(shownTime()).toBe("3:00");
    expect(lastSpoken()).toBe("השעה שלוש");

    press(hourHand(), "ArrowLeft", 3);
    expect(shownTime()).toBe("12:00");
    expect(lastSpoken()).toBe("השעה שתים עשרה");
  });

  it("by touch: near the centre at 12:00 grabs the short hand; the long hand goes the short way; touching the short hand keeps the hour", async () => {
    guestMathHub("א׳");
    await openLesson();
    // The face drawn 200px across at the page's corner, so pixels are clock-face units from (100, 100).
    const face = hourHand().closest("svg")!;
    face.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect;
    let captured = false;
    Object.assign(face, { setPointerCapture: () => { captured = true; }, hasPointerCapture: () => captured });
    /** A pointer `distance` units from the centre at `degrees` clockwise from 12. */
    const at = (degrees: number, distance: number) => {
      const a = (degrees * Math.PI) / 180;
      return { pointerId: 1, clientX: 100 + distance * Math.sin(a), clientY: 100 - distance * Math.cos(a) };
    };

    // The hands overlap at 12:00: a touch near the centre takes the short hand to 3.
    fireEvent.pointerDown(face, at(0, 35));
    fireEvent.pointerMove(face, at(90, 35));
    expect(shownTime()).toBe("3:00");

    // Further out, the long hand: from 12 back to the 9 the short way is 2:45, the short hand now drawn past the 2.
    captured = false;
    fireEvent.pointerDown(face, at(270, 68));
    expect(shownTime()).toBe("2:45");
    // Touching the short hand where it is drawn leaves the hour alone.
    captured = false;
    fireEvent.pointerDown(face, at(2 * 30 + 45 / 2, 35));
    expect(shownTime()).toBe("2:45");
  });

  it("moves the minute hand by five minutes, carrying the hour across 12; the hour hand keeps the minutes", async () => {
    speech.voices = [HEBREW];
    guestMathHub("א׳");
    await openLesson();
    press(hourHand(), "ArrowRight", 3);

    press(minuteHand(), "ArrowRight");
    expect(shownTime()).toBe("3:05");
    expect(minuteHand().getAttribute("aria-valuenow")).toBe("5");
    expect(lastSpoken()).toBe("השעה שלוש וחמישה");

    press(minuteHand(), "ArrowRight", 5);
    expect(shownTime()).toBe("3:30");
    expect(lastSpoken()).toBe("השעה שלוש וחצי");

    press(minuteHand(), "ArrowRight", 3);
    expect(shownTime()).toBe("3:45");
    expect(lastSpoken()).toBe("השעה רבע לארבע");

    press(hourHand(), "ArrowRight");
    expect(shownTime()).toBe("4:45");

    press(minuteHand(), "ArrowRight", 3);
    expect(shownTime()).toBe("5:00");
    expect(lastSpoken()).toBe("השעה חמש");

    press(minuteHand(), "ArrowLeft");
    expect(shownTime()).toBe("4:55");
    expect(lastSpoken()).toBe("השעה חמישה לחמש");
  });

  it("is silent without a Hebrew voice, and has no 🔇 then", async () => {
    guestMathHub("א׳");
    await openLesson();
    press(hourHand(), "ArrowRight");
    rest();
    expect(shownTime()).toBe("1:00");
    expect(speech.spoken).toEqual([]);
    expect(screen.queryByRole("switch", { name: "השתקת ההקראה" })).toBeNull();
  });

  it("says only where the hands stop, not every step on the way", async () => {
    speech.voices = [HEBREW];
    guestMathHub("א׳");
    await openLesson();
    press(minuteHand(), "ArrowRight", 6);
    expect(speech.spoken).toEqual([]);
    expect(lastSpoken()).toBe("השעה שתים עשרה וחצי");
    expect(speech.texts()).toEqual(["השעה שתים עשרה וחצי"]);
  });

  it("keeps quiet with Math's 🔇 on, which it shares with the rounds", async () => {
    speech.voices = [HEBREW];
    guestMathHub("א׳");
    await openLesson();
    const mute = screen.getByRole("switch", { name: "השתקת ההקראה" });
    press(hourHand(), "ArrowRight");
    fireEvent.click(mute);
    rest();
    expect(mute.getAttribute("aria-checked")).toBe("true");
    press(hourHand(), "ArrowRight");
    rest();
    expect(speech.spoken).toEqual([]);

    fireEvent.click(mute);
    press(hourHand(), "ArrowRight");
    expect(lastSpoken()).toBe("השעה שלוש");
  });
});

const exerciseNumber = () => screen.getByRole("status", { name: "Exercise number" }).textContent;
const choices = () => within(screen.getByRole("group", { name: "Choices" })).getAllByRole("button");
const summary = () => screen.getByRole("status", { name: "Round summary" }).textContent;
/** The time shown in digits, e.g. "3:05". */
const shownDigits = () => screen.getByRole("math", { name: "Exercise" }).textContent!;

describe("What time is it?", () => {
  /** The time the shown clock shows, e.g. "3:05". */
  const clockTime = () => screen.getByRole("img", { name: /^\d+:\d\d$/ }).getAttribute("aria-label")!;

  it("plays a round of clocks with three time choices, one right", async () => {
    guestMathHub("א׳");
    fireEvent.click(await screen.findByRole("link", { name: /מה השעה/ }));

    expect(choices()).toHaveLength(3);
    const wrong = choices().find((b) => b.textContent !== clockTime())!;
    fireEvent.click(wrong);
    expect(exerciseNumber()).toBe("1 / 10");

    for (let i = 1; i <= 10; i++) {
      const right = choices().filter((b) => b.textContent === clockTime());
      expect(right).toHaveLength(1);
      fireEvent.click(right[0]);
    }
    expect(summary()).toContain("9 / 10");
  });
});

describe("Set the clock", () => {
  /** Turns the hands to `time` ("3:05") from where they are. */
  const setHands = (time: string) => {
    const [hour, minute] = time.split(":").map(Number);
    const now = () => Number(minuteHand().getAttribute("aria-valuenow"));
    while (now() !== minute) press(minuteHand(), "ArrowRight");
    while (hourHand().getAttribute("aria-valuenow") !== String(hour)) press(hourHand(), "ArrowRight");
  };
  const check = () => fireEvent.click(screen.getByRole("button", { name: "✓" }));

  it("never starts the hands on the asked time, so ✓ alone isn't right (12:00 asked)", async () => {
    // Draws alternate so the hour is 12 and the minute 0: every Exercise asks 12:00.
    let draw = 1;
    vi.spyOn(Math, "random").mockImplementation(() => (draw++ % 2 === 0 ? 0.99 : 0));
    guestMathHub("א׳");
    fireEvent.click(await screen.findByRole("link", { name: /כוונו את השעון/ }));
    expect(shownDigits()).toBe("12:00");
    check();
    expect(exerciseNumber()).toBe("1 / 10");
    // The first try was wrong: the hands start elsewhere, and moving them to 12:00 is right.
    setHands("12:00");
    check();
    expect(exerciseNumber()).toBe("2 / 10");
    vi.restoreAllMocks();
  });

  it("plays a round of setting both hands, with a retry and a reveal after two misses", async () => {
    speech.voices = [HEBREW];
    guestMathHub("א׳");
    fireEvent.click(await screen.findByRole("link", { name: /כוונו את השעון/ }));
    expect(lastSpoken()).toMatch(/^הזיזו את השעון ל/);

    // A wrong try, then right on the retry.
    const first = shownDigits();
    setHands(first === "6:30" ? "7:30" : "6:30");
    check();
    expect(exerciseNumber()).toBe("1 / 10");
    setHands(first);
    check();
    expect(exerciseNumber()).toBe("2 / 10");

    // Two misses show the right time on a clock with no hands to move.
    const second = shownDigits();
    const wrong = second === "6:30" ? "7:30" : "6:30";
    setHands(wrong);
    check();
    setHands(wrong);
    check();
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.queryByRole("button", { name: "✓" })).toBeNull();
    expect(screen.getByRole("img", { name: second })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /הבא/ }));

    for (let i = 3; i <= 10; i++) {
      expect(exerciseNumber()).toBe(`${i} / 10`);
      setHands(shownDigits());
      check();
    }
    expect(summary()).toContain("8 / 10");
  });
});

describe("Match the clock", () => {
  it("plays a round of a time in digits and three clocks to choose, one right", async () => {
    guestMathHub("א׳");
    fireEvent.click(await screen.findByRole("link", { name: /התאימו שעון/ }));

    expect(choices()).toHaveLength(3);
    for (const c of choices()) expect(within(c).getByRole("img", { name: /^\d+:\d\d$/ })).toBeTruthy();
    fireEvent.click(choices().find((b) => b.getAttribute("aria-label") !== shownDigits())!);
    expect(exerciseNumber()).toBe("1 / 10");

    for (let i = 1; i <= 10; i++) {
      const right = choices().filter((b) => within(b).getByRole("img").getAttribute("aria-label") === shownDigits());
      expect(right).toHaveLength(1);
      fireEvent.click(right[0]);
    }
    expect(summary()).toContain("9 / 10");
  });
});
