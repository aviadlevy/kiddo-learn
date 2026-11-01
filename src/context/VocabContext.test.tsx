import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { ReactNode } from "react";
import { VocabProvider, useVocab } from "./VocabContext";
import { DifficultyProvider, useDifficulty } from "./DifficultyContext";
import { vocabularyWords } from "@/data/learningData";

const wrapper = ({ children }: { children: ReactNode }) => (
  <DifficultyProvider>
    <VocabProvider>{children}</VocabProvider>
  </DifficultyProvider>
);
const setup = () => renderHook(() => ({ vocab: useVocab(), diff: useDifficulty() }), { wrapper });

const easyWord = vocabularyWords.find((w) => (w.difficulty ?? "easy") === "easy")!;
const expertWord = vocabularyWords.find((w) => w.difficulty === "expert")!;
const custom = { english: "Rocket", hebrew: "חללית", emoji: "🚀", category: "Custom" };

describe("VocabContext", () => {
  beforeEach(() => localStorage.clear());

  it("starts with every word enabled and filters by difficulty", () => {
    const { result } = setup();
    const active = () => result.current.vocab.activeWords.map((w) => w.english);
    expect(result.current.vocab.enabledSet.size).toBe(vocabularyWords.length);
    expect(active()).toContain(easyWord.english);
    expect(active()).not.toContain(expertWord.english);

    act(() => result.current.diff.setDifficulty("expert"));
    expect(active()).toContain(expertWord.english);
  });

  it("toggles words off and remembers it after reload", () => {
    const { result, unmount } = setup();
    act(() => result.current.vocab.toggleWord(easyWord.english));
    expect(result.current.vocab.activeWords.map((w) => w.english)).not.toContain(easyWord.english);
    unmount();

    const { result: reloaded } = setup();
    expect(reloaded.current.vocab.enabledSet.has(easyWord.english)).toBe(false);
  });

  it("adds and removes custom words, enabled by default", () => {
    const { result } = setup();
    act(() => result.current.vocab.addCustomWord(custom));
    expect(result.current.vocab.activeWords.map((w) => w.english)).toContain("Rocket");

    act(() => result.current.vocab.removeCustomWord("Rocket"));
    expect(result.current.vocab.allWords.map((w) => w.english)).not.toContain("Rocket");
    expect(result.current.vocab.enabledSet.has("Rocket")).toBe(false);
  });

  it("renaming a built-in word twice keeps one entry and keeps it enabled", () => {
    const { result } = setup();
    const total = result.current.vocab.allWords.length;
    act(() => result.current.vocab.editWord(easyWord.english, { ...easyWord, english: "Puppy" }));
    act(() => result.current.vocab.editWord("Puppy", { ...easyWord, english: "Doggy" }));

    const names = result.current.vocab.allWords.map((w) => w.english);
    expect(names).toContain("Doggy");
    expect(names).not.toContain("Puppy");
    expect(names.length).toBe(total);
    expect(result.current.vocab.enabledSet.has("Doggy")).toBe(true);
  });

  it("survives corrupted storage", () => {
    localStorage.setItem("vocab-custom", "{not json");
    const { result } = setup();
    expect(result.current.vocab.customWords).toEqual([]);
  });
});
