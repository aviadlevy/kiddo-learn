import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APPLE_ENGLISH, APPLE_HEBREW, installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "@/test/fakeSpeech";
import { LINES } from "./lines";

// sayLine keeps its audio and any waiting line in the module: each test gets a fresh one.
const load = async () => ({ ...(await import("./sayLine")), ...(await import("@/lib/speech")) });

let speech: FakeSpeech;
beforeEach(() => {
  vi.resetModules();
  speech = installFakeSpeech();
  speech.voices = [APPLE_ENGLISH, APPLE_HEBREW];
});
afterEach(() => {
  vi.useRealTimers();
  vi.doUnmock("./voice/wrong.m4a?url");
  removeFakeSpeech();
});

describe("sayLine", () => {
  it("a tap plays at once and cuts device speech", async () => {
    const { sayLine } = await load();
    speech.speaking = true;
    sayLine("english");
    expect(speech.played).toEqual(["english"]);
    expect(speech.cancels).toBe(1);
  });

  it("a line he says by himself waits for device speech to finish, then plays", async () => {
    const { sayLine } = await load();
    vi.useFakeTimers();
    speech.speaking = true;
    sayLine("round-end", { waitForSpeech: true });
    vi.advanceTimersByTime(3000);
    expect(speech.played).toEqual([]);
    expect(speech.cancels).toBe(0);
    speech.speaking = false;
    vi.advanceTimersByTime(100);
    expect(speech.played).toEqual(["round-end"]);
  });

  it("also waits for speech queued but not yet started", async () => {
    const { sayLine } = await load();
    vi.useFakeTimers();
    speech.pending = true;
    sayLine("round-end", { waitForSpeech: true });
    expect(speech.played).toEqual([]);
    speech.pending = false;
    vi.advanceTimersByTime(100);
    expect(speech.played).toEqual(["round-end"]);
  });

  it("plays anyway after 10s of device speech that never ends", async () => {
    const { sayLine } = await load();
    vi.useFakeTimers();
    speech.speaking = true;
    sayLine("round-end", { waitForSpeech: true });
    vi.advanceTimersByTime(9900);
    expect(speech.played).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(speech.played).toEqual(["round-end"]);
  });

  it("a newer line replaces one still waiting", async () => {
    const { sayLine } = await load();
    vi.useFakeTimers();
    speech.speaking = true;
    sayLine("round-end", { waitForSpeech: true });
    sayLine("english");
    speech.speaking = false;
    vi.advanceTimersByTime(1000);
    expect(speech.played).toEqual(["english"]);
  });

  it("a Word said while his line waits cancels it; so does stopLine", async () => {
    const { sayLine, speak, stopLine } = await load();
    vi.useFakeTimers();
    speech.speaking = true;
    sayLine("round-end", { waitForSpeech: true });
    speak("dog");
    speech.speaking = false;
    vi.advanceTimersByTime(1000);
    expect(speech.played).toEqual([]);
    speech.speaking = true;
    sayLine("round-end", { waitForSpeech: true });
    stopLine();
    speech.speaking = false;
    vi.advanceTimersByTime(1000);
    expect(speech.played).toEqual([]);
  });

  it("a Word, a Hebrew sentence or a letter said after him stops his audio", async () => {
    const { sayLine, speak, speakHebrew, speakLetterAndWord } = await load();
    for (const say of [() => speak("dog"), () => speakHebrew("שלום"), () => speakLetterAndWord("A", "apple")]) {
      sayLine("english");
      const pauses = speech.pauses;
      say();
      expect(speech.pauses).toBe(pauses + 1);
    }
  });

  it("a line he says by himself also waits for his own line to end", async () => {
    const { sayLine } = await load();
    vi.useFakeTimers();
    sayLine("cheer");
    sayLine("round-end", { waitForSpeech: true });
    vi.advanceTimersByTime(1000);
    expect(speech.played).toEqual(["cheer"]);
    speech.finish();
    vi.advanceTimersByTime(100);
    expect(speech.played).toEqual(["cheer", "round-end"]);
  });

  it("queued Hebrew speech is said when his line ends, and dropped when he is stopped", async () => {
    const { sayLine, speakHebrew, stopLine } = await load();
    sayLine("cheer");
    speakHebrew("שאלה 2", { queue: true });
    expect(speech.texts()).toEqual([]);
    speech.finish();
    expect(speech.texts()).toEqual(["שאלה 2"]);

    // Leaving the round, or a quick next answer restarting his cheer: the stale reading never comes.
    for (const stop of [() => stopLine(), () => sayLine("cheer")]) {
      sayLine("cheer");
      speakHebrew("stale", { queue: true });
      stop();
      if (speech.playing) speech.finish();
      expect(speech.texts()).not.toContain("stale");
    }
  });

  it("preloads a line's file once, and plays the preloaded file", async () => {
    const Audio = vi.spyOn(window, "Audio");
    const { preloadRoundEnd, sayLine } = await load();
    preloadRoundEnd();
    expect(Audio.mock.results.map((r) => (r.value as HTMLAudioElement).preload)).toEqual(["auto", "auto"]);
    sayLine("round-end");
    expect(Audio).toHaveBeenCalledTimes(2);
    expect(speech.played).toEqual(["round-end"]);
  });

  it("a line with no file falls back to the device voice", async () => {
    vi.doMock("./voice/wrong.m4a?url", () => ({ default: undefined }));
    const { sayLine } = await load();
    sayLine("wrong");
    expect(speech.played).toEqual([]);
    expect(speech.texts()).toEqual([LINES.wrong.text]);
  });
});
