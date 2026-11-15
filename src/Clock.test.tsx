import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { openDevice } from "./test/familyApp";

const HEBREW = { lang: "he-IL", name: "Carmit" } as SpeechSynthesisVoice;

/** The browser's speech API, stubbed: the texts spoken. */
class FakeSpeech extends EventTarget {
  voices: SpeechSynthesisVoice[] = [];
  spoken: string[] = [];
  getVoices = () => this.voices;
  cancel = () => {};
  speak = (u: SpeechSynthesisUtterance) => { this.spoken.push(u.text); };
}
class FakeUtterance {
  lang = "";
  rate = 1;
  voice: SpeechSynthesisVoice | null = null;
  constructor(public text: string) {}
}

let speech: FakeSpeech;
beforeEach(() => {
  speech = new FakeSpeech();
  Object.assign(window, { speechSynthesis: speech, SpeechSynthesisUtterance: FakeUtterance });
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  delete (window as { speechSynthesis?: unknown }).speechSynthesis;
});

/** A Guest Device on the Math hub, playing Grade `letter`. */
function guestMathHub(letter: string) {
  openDevice(memoryKV(), "/math");
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: letter }));
}

const LESSON = /שעון/;
const hand = () => screen.getByRole("slider", { name: "מחוג השעות" });
const shownTime = () => screen.getByRole("status", { name: "Time" }).textContent;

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
    fireEvent.click(await screen.findByRole("link", { name: LESSON }));
    expect(shownTime()).toBe("12:00");

    fireEvent.keyDown(hand(), { key: "ArrowRight" });
    expect(shownTime()).toBe("1:00");
    expect(hand().getAttribute("aria-valuenow")).toBe("1");
    expect(speech.spoken[speech.spoken.length - 1]).toBe("השעה אחת");

    fireEvent.keyDown(hand(), { key: "ArrowRight" });
    fireEvent.keyDown(hand(), { key: "ArrowRight" });
    expect(shownTime()).toBe("3:00");
    expect(speech.spoken[speech.spoken.length - 1]).toBe("השעה שלוש");

    fireEvent.keyDown(hand(), { key: "ArrowLeft" });
    fireEvent.keyDown(hand(), { key: "ArrowLeft" });
    fireEvent.keyDown(hand(), { key: "ArrowLeft" });
    expect(shownTime()).toBe("12:00");
    expect(speech.spoken[speech.spoken.length - 1]).toBe("השעה שתים עשרה");
  });

  it("is silent without a Hebrew voice", async () => {
    guestMathHub("א׳");
    fireEvent.click(await screen.findByRole("link", { name: LESSON }));
    fireEvent.keyDown(hand(), { key: "ArrowRight" });
    expect(shownTime()).toBe("1:00");
    expect(speech.spoken).toEqual([]);
  });
});

describe("What time is it?", () => {
  const exerciseNumber = () => screen.getByRole("status", { name: "Exercise number" }).textContent;
  /** The time the shown clock shows, e.g. "3:00". */
  const clockTime = () => screen.getByRole("img", { name: /^\d+:00$/ }).getAttribute("aria-label")!;
  const choices = () => within(screen.getByRole("group", { name: "Choices" })).getAllByRole("button");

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
    expect(screen.getByRole("status", { name: "Round summary" }).textContent).toContain("9 / 10");
  });
});
