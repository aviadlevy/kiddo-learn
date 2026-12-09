import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { APPLE_HEBREW, installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "@/test/fakeSpeech";
import { joinPrefixToNumber, speakHebrew } from "./speech";

describe("joinPrefixToNumber", () => {
  it("joins ל- to the number with a sheva, so the voice says 'le-3', not 'lamed'", () => {
    expect(joinPrefixToNumber("כמה צריך להוסיף ל-3 כדי לקבל 10?")).toBe("כמה צריך להוסיף לְ3 כדי לקבל 10?");
  });

  it("joins מ- to the number with a hiriq", () => {
    expect(joinPrefixToNumber("כמה זה חצי מ-8?")).toBe("כמה זה חצי מִ8?");
  });

  it("also at the start of the text", () => {
    expect(joinPrefixToNumber("ל-5 או ל-7?")).toBe("לְ5 או לְ7?");
  });

  it("leaves a hyphen that isn't a lone ל or מ before a number", () => {
    expect(joinPrefixToNumber("מ-ל, אל-3, ב-4")).toBe("מ-ל, אל-3, ב-4");
  });
});

describe("speakHebrew", () => {
  let speech: FakeSpeech;
  beforeEach(() => {
    speech = installFakeSpeech();
    speech.voices = [APPLE_HEBREW];
  });
  afterEach(removeFakeSpeech);

  it("speaks the prefix joined to the number", () => {
    speakHebrew("כמה זה 12 לחלק ל-3?");
    expect(speech.texts()).toEqual(["כמה זה 12 לחלק לְ3?"]);
  });
});
