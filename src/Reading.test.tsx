import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { cleanup, screen, fireEvent, waitFor } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { countingFetch, openDevice, setLevel } from "./test/familyApp";
import { readingSentences } from "@/data/learningData";
import { installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "./test/fakeSpeech";
import { textOf } from "./test/textOf";

let speech: FakeSpeech;
beforeEach(() => { speech = installFakeSpeech(); });
afterEach(() => { cleanup(); localStorage.clear(); removeFakeSpeech(); });

/** The sentence on screen, looked up in the data by its shown text. */
const shownSentence = () => {
  const text = screen.getByText(/______/).textContent!;
  return readingSentences.find((s) => s.sentence.replace("___", "______") === text)!;
};

describe("Reading", () => {
  it.each([["easy", 3], ["medium", 4], ["hard", 6]] as const)("plays a whole %s round to the score screen, offering %i of the sentence's own options", async (level, optionCount) => {
    openDevice(countingFetch(memoryKV()), "/reading");
    setLevel(level);
    for (let i = 0; i < readingSentences.length; i++) {
      const sentence = shownSentence();
      const offered = sentence.options.map((o) => screen.queryByRole("button", { name: o })).filter(Boolean);
      expect(offered, sentence.sentence).toHaveLength(optionCount); // the answer + distractors, all authored for this sentence
      fireEvent.click(screen.getByRole("button", { name: sentence.missingWord }));
      fireEvent.click(screen.getByRole("button", { name: /הבא/ }));
      // The answered card animates out before the next sentence shows.
      if (i < readingSentences.length - 1) await waitFor(() => expect(shownSentence()).not.toBe(sentence));
    }
    const n = readingSentences.length;
    expect(screen.getByText((_, el) => el?.tagName === "P" && textOf(el) === `ניקוד: ${n} / ${n} ⭐`)).toBeTruthy();
  });

  it("reads the sentence aloud without saying the missing word", () => {
    openDevice(countingFetch(memoryKV()), "/reading");
    const sentence = shownSentence();
    fireEvent.click(screen.getByRole("button", { name: "השמעת המשפט" }));
    expect(speech.texts()).toEqual([sentence.sentence.replace("___", "something")]);
  });
});
