import { createContext, useContext, useMemo, useState, ReactNode } from "react";
import { VocabWord, vocabularyWords as builtInWords } from "@/data/learningData";
import { FamilyTransport } from "./transport";
import { BankWord, WordBankDelta, addWord, deleteWord, editWord, wordBank } from "./wordBank";

interface FamilyStore {
  /** The Word Bank: built-in Words with Parent edits, plus Parent-added Words. */
  words: BankWord[];
  /** Words the Word Games play: the Active List, which is always All Words for now. */
  activeWords: BankWord[];
  /** Adds a new Word. Throws WordBankError if it's already in the Word Bank. */
  addWord(word: VocabWord): void;
  /** Saves the Word currently called `previousEnglish`; a rename onto an existing Word merges them. Throws WordBankError if a rule forbids it. */
  editWord(previousEnglish: string, word: VocabWord): void;
  /** Deletes a Parent-added Word. Throws WordBankError for a built-in Word. */
  deleteWord(english: string): void;
}

const FamilyContext = createContext<FamilyStore | null>(null);

export function FamilyProvider({ transport, children }: { transport: FamilyTransport; children: ReactNode }) {
  const [delta, setDelta] = useState(() => transport.loadWordBank());
  const words = useMemo(() => wordBank(builtInWords, delta), [delta]);

  const commit = (next: WordBankDelta) => {
    transport.saveWordBank(next);
    setDelta(next);
  };

  const store: FamilyStore = {
    words,
    activeWords: words,
    addWord: (word) => commit(addWord(builtInWords, delta, word)),
    editWord: (previousEnglish, word) => commit(editWord(builtInWords, delta, previousEnglish, word)),
    deleteWord: (english) => commit(deleteWord(builtInWords, delta, english)),
  };

  return <FamilyContext.Provider value={store}>{children}</FamilyContext.Provider>;
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error("useFamily must be inside FamilyProvider");
  return ctx;
}
