import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { VocabWord, vocabularyWords as builtInWords } from "@/data/learningData";
import { FamilyError, FamilyTransport, Membership } from "./transport";
import { BankWord, WordBankDelta, addWord, deleteWord, editWord, wordBank } from "./wordBank";

/** This device's place in a Family: a Guest Device, or a Parent or Child Device with the Family as last synced. */
export type DeviceFamily =
  | { role: "guest" }
  | { role: "parent" | "child"; childNickname: string; shareCodes: Membership["shareCodes"] };

interface FamilyStore {
  family: DeviceFamily;
  /** Creates a Family and makes this device its first Parent Device. Throws FamilyError if the server refuses. */
  createFamily(childNickname: string): Promise<void>;
  /** Joins this Guest Device to a Family with a Parent Code or Child Code. Throws FamilyError for an unknown code, or if the device is already in a Family. */
  joinFamily(code: string): Promise<void>;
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
  const [membership, setMembership] = useState(() => transport.loadMembership());

  const commit = (next: WordBankDelta) => {
    transport.saveWordBank(next);
    setDelta(next);
  };

  const join = (next: Membership) => {
    transport.saveMembership(next);
    setMembership(next);
  };

  // Fetch the Family state when the app opens and whenever it becomes visible again.
  const code = membership?.code;
  useEffect(() => {
    if (!code) return;
    const refresh = () => {
      transport.readFamily(code).then(
        (state) => {
          const current = transport.loadMembership();
          // Ignore a late answer for a code this device has since replaced.
          if (current?.code === code) join({ ...current, state });
        },
        // shortcut: a failed refresh keeps the last synced state; #6 tells removed devices instead.
        () => {},
      );
    };
    refresh();
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [code, transport]);

  const family: DeviceFamily = membership
    ? { role: membership.state.role, childNickname: membership.state.child.nickname, shareCodes: membership.shareCodes }
    : { role: "guest" };

  const store: FamilyStore = {
    family,
    createFamily: async (childNickname) => {
      const created = await transport.createFamily(childNickname);
      join({ code: created.parentCode, state: created.state, shareCodes: { parent: created.parentCode, child: created.childCode } });
    },
    joinFamily: async (typedCode) => {
      // Joining again would drop this device's codes; the Child Code may exist nowhere else.
      if (membership) throw new FamilyError("המכשיר הזה כבר במשפחה");
      const code = typedCode.trim();
      const state = await transport.readFamily(code);
      join({ code, state, shareCodes: state.role === "parent" ? { parent: code } : {} });
    },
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
