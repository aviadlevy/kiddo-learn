import { useMemo } from "react";
import type { WordDifficulty } from "@/data/learningData";
import { useDifficulty } from "@/context/DifficultyContext";
import { useFamily } from "./FamilyStore";

const LEVELS: WordDifficulty[] = ["easy", "medium", "hard", "expert"];

/**
 * The Words a level-filtered Word Game plays. On All Words, only those at or below the Difficulty (a Word with no level
 * counts as easy); an Active List plays every Word, so no test Word is hidden.
 */
export const wordsAtLevel = <W extends { difficulty?: WordDifficulty }>(words: W[], level: WordDifficulty, onAllWords: boolean) =>
  onAllWords ? words.filter((w) => LEVELS.indexOf(w.difficulty ?? "easy") <= LEVELS.indexOf(level)) : words;

/** The Active List's Words for Vocabulary, Match and Memory, filtered by the Difficulty on All Words. */
export function useLevelWords() {
  const { activeWords, activeList } = useFamily();
  const { difficulty } = useDifficulty();
  const onAllWords = !activeList;
  return useMemo(() => wordsAtLevel(activeWords, difficulty, onAllWords), [activeWords, difficulty, onAllWords]);
}
