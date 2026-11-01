import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { VocabWord, vocabularyWords as builtInWords } from "@/data/learningData";
import { FamilyError, FamilyState, FamilyTransport, Membership, WordList, WordListDraft } from "./transport";
import { BankWord, WordBankDelta, addWords, deleteWord, editWord, fromFamilyWordBank, wordBank, wordKey, wordWrites } from "./wordBank";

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
  /** The Family's Word Lists, as last synced. Empty on a Guest Device. */
  wordLists: WordList[];
  /** The Active List, or null for All Words. */
  activeList: WordList | null;
  /** Words the Word Games play: the Active List's Words found in the Word Bank, or All Words. */
  activeWords: BankWord[];
  /** Creates a Word List, or saves the one with `id`. Parent Device only; throws FamilyError if refused. */
  saveWordList(draft: WordListDraft, id?: string): Promise<void>;
  /** Deletes a Word List; deleting the Active List falls back to All Words. Parent Device only. */
  deleteWordList(id: string): Promise<void>;
  /** Makes a Word List (or All Words, for null) the Active List. Needs at least 2 Words. Parent Device only. */
  setActiveList(id: string | null): Promise<void>;
  /** Adds new Words. Rejects with WordBankError if one is already in the Word Bank. */
  addWords(words: VocabWord[]): Promise<void>;
  /**
   * Saves the Word currently called `previousEnglish`; a rename onto an existing Word merges them.
   * Every Word List follows the rename. Rejects with WordBankError if a rule forbids it.
   */
  editWord(previousEnglish: string, word: VocabWord): Promise<void>;
  /** Deletes a Parent-added Word and removes it from every Word List. Rejects with WordBankError for a built-in Word. */
  deleteWord(english: string): Promise<void>;
}

const FamilyContext = createContext<FamilyStore | null>(null);

/** Fewest Words a Word List needs to be the Active List. */
const MIN_ACTIVE_WORDS = 2;

export function FamilyProvider({ transport, children }: { transport: FamilyTransport; children: ReactNode }) {
  const [deviceDelta, setDeviceDelta] = useState(() => transport.loadWordBank());
  const [membership, setMembership] = useState(() => transport.loadMembership());
  // A Family device uses the Family's synced Word Bank; a Guest Device keeps its own.
  const syncedWordBank = membership?.state.wordBank;
  const delta = useMemo(
    () => (syncedWordBank ? fromFamilyWordBank(builtInWords, syncedWordBank) : deviceDelta),
    [syncedWordBank, deviceDelta],
  );
  const words = useMemo(() => wordBank(builtInWords, delta), [delta]);

  const commit = (next: WordBankDelta) => {
    transport.saveWordBank(next);
    setDeviceDelta(next);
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

  const wordLists = membership?.state.lists ?? [];
  const activeListId = membership?.state.child.activeListId;
  const activeList = wordLists.find((l) => l.id === activeListId) ?? null;
  const activeWords = useMemo(() => {
    if (!activeList) return words;
    const byKey = new Map(words.map((w) => [wordKey(w.english), w]));
    // A Word missing from the Word Bank (deleted meanwhile by the other Parent) is skipped.
    return activeList.words.flatMap((key) => byKey.get(key) ?? []);
  }, [activeList, words]);

  /** Sends a Parent write and keeps the Family state the server answers with. */
  const parentWrite = async (send: (code: string) => Promise<FamilyState>) => {
    if (membership?.state.role !== "parent") throw new FamilyError("רק מכשיר הורה יכול לשנות רשימות");
    const state = await send(membership.code);
    const current = transport.loadMembership();
    if (current?.code === membership.code) join({ ...current, state });
  };

  /**
   * Applies a Word Bank change: on a Guest Device to its own storage; on a Parent Device to the server.
   * Every Word List whose Words `relist` changes is saved first, so a refused list (an Active List left with too few Words)
   * stops the change before any Word is.
   */
  const changeWordBank = async (next: WordBankDelta, relist: (keys: string[]) => string[] = (keys) => keys) => {
    if (!membership) return commit(next);
    for (const list of wordLists) {
      const keys = [...new Set(relist(list.words))];
      if (keys.length === list.words.length && keys.every((k, i) => k === list.words[i])) continue;
      await parentWrite((code) => transport.saveWordList(code, { name: list.name, testDate: list.testDate, words: keys }, list.id));
    }
    for (const write of wordWrites(delta, next)) await parentWrite((code) => transport.writeWord(code, write));
  };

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
    wordLists,
    activeList,
    activeWords,
    saveWordList: (draft, id) => parentWrite((code) => transport.saveWordList(code, draft, id)),
    deleteWordList: (id) => parentWrite((code) => transport.deleteWordList(code, id)),
    setActiveList: (id) => {
      const list = wordLists.find((l) => l.id === id);
      if (list && list.words.length < MIN_ACTIVE_WORDS) return Promise.reject(new FamilyError("רשימה פעילה צריכה לפחות 2 מילים"));
      return parentWrite((code) => transport.setActiveList(code, id));
    },
    addWords: async (newWords) => changeWordBank(addWords(builtInWords, delta, newWords)),
    editWord: async (previousEnglish, word) => {
      const [from, to] = [wordKey(previousEnglish), wordKey(word.english)];
      await changeWordBank(editWord(builtInWords, delta, previousEnglish, word), (keys) => keys.map((k) => (k === from ? to : k)));
    },
    deleteWord: async (english) => {
      const key = wordKey(english);
      await changeWordBank(deleteWord(builtInWords, delta, english), (keys) => keys.filter((k) => k !== key));
    },
  };

  return <FamilyContext.Provider value={store}>{children}</FamilyContext.Provider>;
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error("useFamily must be inside FamilyProvider");
  return ctx;
}
