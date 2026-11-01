import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { VocabWord, vocabularyWords as defaultWords } from "@/data/learningData";
import { useDifficulty } from "@/context/DifficultyContext";
import type { Difficulty } from "@/context/DifficultyContext";

interface VocabContextType {
  allWords: VocabWord[];
  activeWords: VocabWord[];
  enabledSet: Set<string>;
  toggleWord: (english: string) => void;
  enableAll: () => void;
  disableAll: () => void;
  addCustomWord: (word: VocabWord) => void;
  removeCustomWord: (english: string) => void;
  editWord: (oldEnglish: string, updated: VocabWord) => void;
  customWords: VocabWord[];
  editedWords: Record<string, VocabWord>;
}

const VocabContext = createContext<VocabContextType | null>(null);

const STORAGE_KEY_ENABLED = "vocab-enabled";
const STORAGE_KEY_CUSTOM = "vocab-custom";
const STORAGE_KEY_EDITS = "vocab-edits";

export function VocabProvider({ children }: { children: ReactNode }) {
  const [customWords, setCustomWords] = useState<VocabWord[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_CUSTOM);
      return stored ? JSON.parse(stored) : [];
    } catch { return []; }
  });

  // Edits to default words (keyed by original english)
  const [editedWords, setEditedWords] = useState<Record<string, VocabWord>>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_EDITS);
      return stored ? JSON.parse(stored) : {};
    } catch { return {}; }
  });

  const allWords = [
    ...defaultWords.map((w) => editedWords[w.english] || w),
    ...customWords,
  ];

  const [enabledSet, setEnabledSet] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_ENABLED);
      return stored ? new Set(JSON.parse(stored)) : new Set(allWords.map((w) => w.english));
    } catch { return new Set(allWords.map((w) => w.english)); }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_ENABLED, JSON.stringify([...enabledSet]));
  }, [enabledSet]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(customWords));
  }, [customWords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_EDITS, JSON.stringify(editedWords));
  }, [editedWords]);

  const toggleWord = (english: string) => {
    setEnabledSet((prev) => {
      const next = new Set(prev);
      next.has(english) ? next.delete(english) : next.add(english);
      return next;
    });
  };

  const enableAll = () => setEnabledSet(new Set(allWords.map((w) => w.english)));
  const disableAll = () => setEnabledSet(new Set());

  const addCustomWord = (word: VocabWord) => {
    setCustomWords((prev) => [...prev, word]);
    setEnabledSet((prev) => new Set([...prev, word.english]));
  };

  const removeCustomWord = (english: string) => {
    setCustomWords((prev) => prev.filter((w) => w.english !== english));
    setEnabledSet((prev) => {
      const next = new Set(prev);
      next.delete(english);
      return next;
    });
  };

  const editWord = (oldEnglish: string, updated: VocabWord) => {
    const isCustom = customWords.some((w) => w.english === oldEnglish);
    if (isCustom) {
      setCustomWords((prev) => prev.map((w) => w.english === oldEnglish ? updated : w));
    } else {
      // Find the original default key
      const originalKey = Object.entries(editedWords).find(
        ([, v]) => v.english === oldEnglish
      )?.[0] || oldEnglish;
      setEditedWords((prev) => ({ ...prev, [originalKey]: updated }));
    }
    // Update enabledSet if english name changed
    if (oldEnglish !== updated.english) {
      setEnabledSet((prev) => {
        const next = new Set(prev);
        if (next.has(oldEnglish)) {
          next.delete(oldEnglish);
          next.add(updated.english);
        }
        return next;
      });
    }
  };

  const difficultyOrder: Difficulty[] = ["easy", "medium", "hard", "expert"];
  const { difficulty } = useDifficulty();
  const maxIndex = difficultyOrder.indexOf(difficulty);

  const activeWords = allWords.filter((w) => {
    if (!enabledSet.has(w.english)) return false;
    const wordDiff = w.difficulty || "easy";
    return difficultyOrder.indexOf(wordDiff) <= maxIndex;
  });

  return (
    <VocabContext.Provider value={{ allWords, activeWords, enabledSet, toggleWord, enableAll, disableAll, addCustomWord, removeCustomWord, editWord, customWords, editedWords }}>
      {children}
    </VocabContext.Provider>
  );
}

export function useVocab() {
  const ctx = useContext(VocabContext);
  if (!ctx) throw new Error("useVocab must be inside VocabProvider");
  return ctx;
}
