import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { createFamily, openDevice, reopenApp } from "./test/familyApp";
import { hebrewVoice } from "@/lib/speech";
import { ANDROID_HEBREW, ANDROID_VOICES, APPLE_ENGLISH as ENGLISH, APPLE_HEBREW as HEBREW, installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "./test/fakeSpeech";

const TOPIC = /חיבור וחיסור עד 10/;
let speech: FakeSpeech;
beforeEach(() => {
  speech = installFakeSpeech();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  removeFakeSpeech();
});

const exercise = () => screen.getByRole("math", { name: "תרגיל" });
function rightAnswer() {
  const [, a, op, b] = exercise().textContent!.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
  return op === "+" ? Number(a) + Number(b) : Number(a) - Number(b);
}
const pad = () => screen.getByRole("group", { name: "לוח מספרים" });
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
const mute = () => screen.getByRole("switch", { name: "השתקה" });

/** A Guest Device in a Grade 1 round. */
async function guestRound() {
  openDevice(memoryKV(), "/math");
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: "א׳" }));
  fireEvent.click(await screen.findByRole("link", { name: TOPIC }));
}

describe("Hebrew voice in Math", () => {
  it("with a Hebrew voice, each Exercise is read once on appearance, 🔊 replays it, and a right answer plays Pandi's כל הכבוד, then reads the next", async () => {
    speech.voices = [ENGLISH, HEBREW];
    await guestRound();
    expect(speech.spoken).toEqual([{ text: spokenNow(), lang: "he-IL", voice: HEBREW }]);

    fireEvent.click(replay()!);
    expect(speech.texts()).toEqual([spokenNow(), spokenNow()]);

    const first = spokenNow();
    answer(rightAnswer());
    expect(speech.played).toEqual(["cheer"]);
    // The next Exercise is read after his line, not over it.
    expect(speech.texts()).toEqual([first, first]);
    speech.finish();
    expect(speech.texts()).toEqual([first, first, spokenNow()]);

    answer(rightAnswer() + 1);
    expect(speech.texts()).toHaveLength(3);
  });

  it("leaving a round stops its speech", async () => {
    speech.voices = [HEBREW];
    await guestRound();
    const before = speech.cancels;
    fireEvent.click(screen.getByRole("link", { name: /Kiddo Learn/ }));
    expect(speech.cancels).toBeGreaterThan(before);
  });

  it("finds Android's Hebrew voice, named with an underscore (he_IL)", async () => {
    speech.voices = ANDROID_VOICES;
    await guestRound();
    expect(speech.spoken).toEqual([{ text: spokenNow(), lang: "he-IL", voice: ANDROID_HEBREW }]);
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
    await createFamily(kv, "Jane");
    // Jane and John, both in Grade 1, on the Parent Device.
    const children = () => screen.getByRole("region", { name: "ילדים" });
    fireEvent.click(within(children()).getByRole("button", { name: /הוספת ילד\/ה/ }));
    const form = within(children()).getByRole("form", { name: "ילד/ה חדש/ה" });
    fireEvent.change(within(form).getByLabelText(/^כינוי/), { target: { value: "John" } });
    fireEvent.click(within(within(form).getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: "א׳" }));
    fireEvent.click(within(form).getByRole("button", { name: "הוספה" }));
    await within(children()).findByRole("group", { name: "John" });

    const playAs = async (nickname: string) => {
      reopenApp(kv, "/math");
      fireEvent.click(screen.getByRole("button", { name: /משחק\/ת עכשיו|לא את/ }));
      fireEvent.click(within(screen.getByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: new RegExp(nickname) }));
      const math = await screen.findByRole("region", { name: "חשבון" });
      const grade = within(math).queryByRole("radiogroup", { name: "כיתה" });
      if (grade) fireEvent.click(within(grade).getByRole("radio", { name: "א׳" }));
      fireEvent.click(await screen.findByRole("link", { name: TOPIC }));
    };

    await playAs("Jane");
    expect(speech.texts()).toEqual([spokenNow()]);
    fireEvent.click(mute());
    expect(mute().getAttribute("aria-checked")).toBe("true");
    answer(rightAnswer());
    expect(speech.texts()).toHaveLength(1); // no כל הכבוד, no next Exercise
    expect(speech.played).toEqual([]); // Pandi's כל הכבוד follows the mute too
    fireEvent.click(replay()!);
    expect(speech.texts()).toEqual([expect.any(String), spokenNow()]);

    speech.spoken = [];
    await playAs("John");
    expect(speech.texts()).toEqual([spokenNow()]);
    expect(mute().getAttribute("aria-checked")).toBe("false");

    speech.spoken = [];
    await playAs("Jane");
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
    expect(speech.played).toEqual(["cheer"]);
    speech.finish();
    expect(speech.texts()).toEqual([expect.any(String), spokenNow()]);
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

describe("Memory", () => {
  it("reads each turned card in its own language: English in English, Hebrew in Hebrew", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0); // a fixed deal whose first two cards are one English and one Hebrew
    speech.voices = [ENGLISH, HEBREW];
    openDevice(memoryKV(), "/memory");
    const cards = () => within(screen.getByRole("group", { name: "קלפים" })).getAllByRole("button");
    fireEvent.click(cards()[0]);
    fireEvent.click(cards()[1]);
    const shown = [cards()[0].textContent!, cards()[1].textContent!];
    const langOf = (text: string) => (/[א-ת]/.test(text) ? "he-IL" : "en-US");
    expect(shown.map(langOf).sort()).toEqual(["en-US", "he-IL"]);
    expect(speech.spoken.map(({ text, lang }) => ({ text, lang }))).toEqual(
      shown.map((face) => ({ text: face.replace(/\p{Extended_Pictographic}/gu, "").trim(), lang: langOf(face) })),
    );
  });
});

describe("🔇 in English", () => {
  it("silences opening a letter, and its 🔊 still speaks", () => {
    speech.voices = [ENGLISH];
    openDevice(memoryKV(), "/letters");
    fireEvent.click(mute());
    fireEvent.click(screen.getAllByRole("button", { name: /^A/ })[0]);
    expect(speech.spoken).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: /השמעה/ }));
    expect(speech.texts()[0]).toBe("a");
  });

  it("silences turning a Memory card", () => {
    speech.voices = [ENGLISH, HEBREW];
    openDevice(memoryKV(), "/memory");
    fireEvent.click(mute());
    fireEvent.click(within(screen.getByRole("group", { name: "קלפים" })).getAllByRole("button")[0]);
    expect(speech.spoken).toEqual([]);
  });

  it("silences picking a Word in Match", () => {
    speech.voices = [ENGLISH];
    openDevice(memoryKV(), "/match");
    fireEvent.click(mute());
    fireEvent.click(within(screen.getByRole("group", { name: "אנגלית" })).getAllByRole("button")[0]);
    expect(speech.spoken).toEqual([]);
  });

  it("turning it on stops what is being said", () => {
    speech.voices = [ENGLISH];
    openDevice(memoryKV(), "/letters");
    fireEvent.click(screen.getAllByRole("button", { name: /^A/ })[0]);
    const before = speech.cancels;
    fireEvent.click(mute());
    expect(speech.cancels).toBeGreaterThan(before);
  });
});
