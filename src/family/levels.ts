import { useMemo } from "react";
import { LEVELS, type Level } from "./rules";
import { useDifficulty } from "@/context/DifficultyContext";
import { useFamily } from "./FamilyStore";


/**
 * The Words a level-filtered Word Game plays. On All Words, only those at or below the Difficulty (a Word with no level
 * counts as easy); an Active List plays every Word, so no test Word is hidden.
 */
export const wordsAtLevel = <W extends { difficulty?: Level }>(words: W[], level: Level, onAllWords: boolean) =>
  onAllWords ? words.filter((w) => LEVELS.indexOf(w.difficulty ?? "easy") <= LEVELS.indexOf(level)) : words;

/** The Active List's Words for Vocabulary, Match and Memory, filtered by the Difficulty on All Words. */
export function useLevelWords() {
  const { activeWords, activeList } = useFamily();
  const { difficulty } = useDifficulty();
  const onAllWords = !activeList;
  return useMemo(() => wordsAtLevel(activeWords, difficulty, onAllWords), [activeWords, difficulty, onAllWords]);
}
