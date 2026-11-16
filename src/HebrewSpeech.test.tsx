import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { act, cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { createFamily, openDevice, reopenApp } from "./test/familyApp";
import { hebrewVoice } from "@/lib/speech";

const TOPIC = /חיבור וחיסור עד 10/;
const HEBREW = { lang: "he-IL", name: "Carmit" } as SpeechSynthesisVoice;
const ENGLISH = { lang: "en-US", name: "Samantha Female" } as SpeechSynthesisVoice;

/** The browser's speech API, stubbed: what was spoken, in which language and voice. */
class FakeSpeech extends EventTarget {
  voices: SpeechSynthesisVoice[] = [];
  spoken: { text: string; lang: string; voice: SpeechSynthesisVoice | null }[] = [];
  getVoices = () => this.voices;
  cancels = 0;
  cancel = () => { this.cancels++; };
  speak = (u: SpeechSynthesisUtterance) => { this.spoken.push({ text: u.text, lang: u.lang, voice: u.voice }); };
  /** A voice arriving after the page loaded, as browsers announce it. */
  load(voices: SpeechSynthesisVoice[]) {
    this.voices = voices;
    act(() => { this.dispatchEvent(new Event("voiceschanged")); });
  }
  texts = () => this.spoken.map((s) => s.text);
}

class FakeUtterance {
  lang = "";
  rate = 1;
  pitch = 1;
  voice: SpeechSynthesisVoice | null = null;
  onend: (() => void) | null = null;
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

const exercise = () => screen.getByRole("math", { name: "Exercise" });
function rightAnswer() {
  const [, a, op, b] = exercise().textContent!.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
  return op === "+" ? Number(a) + Number(b) : Number(a) - Number(b);
}
const pad = () => screen.getByRole("group", { name: "Number pad" });
function answer(n: number) {
  for (const digit of String(n)) fireEvent.click(within(pad()).getByRole("button", { name: digit }));
  fireEvent.click(within(pad()).getByRole("button", { name: "בדיקה" }));
}
/** The spoken sentence of the shown Exercise, e.g. "כמה זה 7 ועוד 5?". */
const spokenNow = () => {
  const [, a, op, b] = exercise().textContent!.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
  return `כמה זה ${a} ${op === "+" ? "ועוד" : "פחות"} ${b}?`;
};
const replay = () => screen.queryByRole("button", { name: "השמעה חוזרת" });
const mute = () => screen.getByRole("switch", { name: "השתקת ההקראה" });

/** A Guest Device in a Grade 1 round. */
async function guestRound() {
  openDevice(memoryKV(), "/math");
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: "א׳" }));
  fireEvent.click(await screen.findByRole("link", { name: TOPIC }));
}

describe("Hebrew voice in Math", () => {
  it("with a Hebrew voice, each Exercise is read once on appearance, 🔊 replays it, and a right answer plays כל הכבוד", async () => {
    speech.voices = [ENGLISH, HEBREW];
    await guestRound();
    expect(speech.spoken).toEqual([{ text: spokenNow(), lang: "he-IL", voice: HEBREW }]);

    fireEvent.click(replay()!);
    expect(speech.texts()).toEqual([spokenNow(), spokenNow()]);

    const first = spokenNow();
    answer(rightAnswer());
    expect(speech.texts()).toEqual([first, first, "כל הכבוד", spokenNow()]);

    answer(rightAnswer() + 1);
    expect(speech.texts()).toHaveLength(4);
  });

  it("leaving a round stops its speech", async () => {
    speech.voices = [HEBREW];
    await guestRound();
    const before = speech.cancels;
    fireEvent.click(screen.getByRole("link", { name: /Kiddo Learn/ }));
    expect(speech.cancels).toBeGreaterThan(before);
  });

  it("finds Android's Hebrew voice, named with an underscore (he_IL)", async () => {
    const android = { lang: "he_IL", name: "Hebrew Israel" } as SpeechSynthesisVoice;
    speech.voices = [{ lang: "hi_IN", name: "Hindi India" } as SpeechSynthesisVoice, { lang: "hr_HR", name: "Croatian" } as SpeechSynthesisVoice, android];
    await guestRound();
    expect(speech.spoken).toEqual([{ text: spokenNow(), lang: "he-IL", voice: android }]);
  });

  it("finds Hebrew under its old code (iw_IL), and nothing when only other languages exist", () => {
    const old = { lang: "iw_IL", name: "Hebrew" } as SpeechSynthesisVoice;
    speech.voices = [{ lang: "hr", name: "Croatian" } as SpeechSynthesisVoice, old];
    expect(hebrewVoice()).toBe(old);
    speech.voices = [{ lang: "hr", name: "Croatian" } as SpeechSynthesisVoice, { lang: "hi_IN", name: "Hindi" } as SpeechSynthesisVoice];
    expect(hebrewVoice()).toBeUndefined();
  });

  it("picks up a Hebrew voice that loads after the page", async () => {
    await guestRound();
    expect(replay()).toBeNull();
    speech.load([HEBREW]);
    expect(speech.texts()).toEqual([spokenNow()]);
    expect(replay()).toBeTruthy();
  });

  it("without a Hebrew voice speaks nothing and shows no 🔊", async () => {
    speech.voices = [ENGLISH];
    await guestRound();
    answer(rightAnswer());
    expect(speech.spoken).toEqual([]);
    expect(replay()).toBeNull();
  });

  it("🔇 stops the automatic reading and כל הכבוד for the Playing Child on this device only; 🔊 still works", async () => {
    speech.voices = [HEBREW];
    const kv = memoryKV();
    await createFamily(kv, "Noa");
    // Noa and Tom, both in Grade 1, on the Parent Device.
    const children = () => screen.getByRole("region", { name: "Children" });
    fireEvent.click(within(children()).getByRole("button", { name: /הוספת ילד\/ה/ }));
    const form = within(children()).getByRole("form", { name: "New Child" });
    fireEvent.change(within(form).getByLabelText(/^כינוי/), { target: { value: "Tom" } });
    fireEvent.click(within(within(form).getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: "א׳" }));
    fireEvent.click(within(form).getByRole("button", { name: "הוספה" }));
    await within(children()).findByRole("group", { name: "Tom" });

    const playAs = async (nickname: string) => {
      reopenApp(kv, "/math");
      fireEvent.click(screen.getByRole("button", { name: /משחק\/ת עכשיו|לא את/ }));
      fireEvent.click(within(screen.getByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: new RegExp(nickname) }));
      const math = await screen.findByRole("region", { name: "Math" });
      const grade = within(math).queryByRole("radiogroup", { name: "כיתה" });
      if (grade) fireEvent.click(within(grade).getByRole("radio", { name: "א׳" }));
      fireEvent.click(await screen.findByRole("link", { name: TOPIC }));
    };

    await playAs("Noa");
    expect(speech.texts()).toEqual([spokenNow()]);
    fireEvent.click(mute());
    expect(mute().getAttribute("aria-checked")).toBe("true");
    answer(rightAnswer());
    expect(speech.texts()).toHaveLength(1); // no כל הכבוד, no next Exercise
    fireEvent.click(replay()!);
    expect(speech.texts()).toEqual([expect.any(String), spokenNow()]);

    speech.spoken = [];
    await playAs("Tom");
    expect(speech.texts()).toEqual([spokenNow()]);
    expect(mute().getAttribute("aria-checked")).toBe("false");

    speech.spoken = [];
    await playAs("Noa");
    expect(speech.spoken).toEqual([]);
    expect(mute().getAttribute("aria-checked")).toBe("true");
  });

  it("turning 🔇 off doesn't read the shown Exercise again; the next one is read", async () => {
    speech.voices = [HEBREW];
    await guestRound();
    fireEvent.click(mute());
    fireEvent.click(mute());
    expect(mute().getAttribute("aria-checked")).toBe("false");
    expect(speech.texts()).toEqual([spokenNow()]);
    answer(rightAnswer());
    expect(speech.texts()).toEqual([expect.any(String), "כל הכבוד", spokenNow()]);
  });

  it("🔇 works for the round even when the device's storage refuses writes", async () => {
    speech.voices = [HEBREW];
    await guestRound();
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    try {
      fireEvent.click(mute());
      expect(mute().getAttribute("aria-checked")).toBe("true");
    } finally {
      setItem.mockRestore();
    }
  });

  it("🔇 on a Guest Device is remembered for the device", async () => {
    speech.voices = [HEBREW];
    await guestRound();
    fireEvent.click(mute());
    speech.spoken = [];
    reopenApp(memoryKV(), "/math");
    fireEvent.click(await screen.findByRole("link", { name: TOPIC }));
    expect(speech.spoken).toEqual([]);
    expect(mute().getAttribute("aria-checked")).toBe("true");
  });
});

describe("English speech", () => {
  it("still speaks English with the English voice", async () => {
    speech.voices = [HEBREW, ENGLISH];
    openDevice(memoryKV(), "/letters");
    fireEvent.click(screen.getAllByRole("button", { name: /^A/ })[0]);
    expect(speech.spoken[0]).toEqual({ text: "a", lang: "en-US", voice: ENGLISH });
  });
});
