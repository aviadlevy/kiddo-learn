import { createContext, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { VocabWord, vocabularyWords as builtInWords } from "@/data/learningData";
import { FamilyError, FamilyState, FamilyTransport, Membership, MockTestResult, Progress, ProgressWrite, WordList, WordListDraft } from "./transport";
import { BankWord, WordBankDelta, addWords, deleteWord, editWord, fromFamilyWordBank, wordBank, wordKey, wordWrites } from "./wordBank";

/** This device's place in a Family: a Guest Device, or a Parent or Child Device with the Family as last synced. */
export type DeviceFamily =
  /** `removed`: the Family rejected this device's code since the app opened (the codes were reset). */
  | { role: "guest"; removed: boolean }
  | { role: "parent" | "child"; childNickname: string; shareCodes: Membership["shareCodes"] };

interface FamilyStore {
  family: DeviceFamily;
  /** Creates a Family and makes this device its first Parent Device. Throws FamilyError if the server refuses. */
  createFamily(childNickname: string): Promise<void>;
  /** Joins this Guest Device to a Family with a Parent Code or Child Code. Throws FamilyError for an unknown code, or if the device is already in a Family. */
  joinFamily(code: string): Promise<void>;
  /** Replaces both codes, so every other device is removed; this device keeps the new ones to show. Parent Device only. */
  resetCodes(): Promise<void>;
  /** Forgets this device's membership, making it a Guest Device again. The server is unchanged. */
  leaveFamily(): void;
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
  /** Whether a Word is Tricky: it has a Mistake and hasn't since been answered correctly twice in a row. */
  isTricky(english: string): boolean;
  /** The Active List's Tricky Words. */
  trickyWords: BankWord[];
  /** Whether Match and Spelling play only the Tricky Words; ends by itself when none are left. */
  trickyPractice: boolean;
  setTrickyPractice(on: boolean): void;
  /** Reports a Word Game answer about one Word: a Mistake, or a correct answer. Recorded on a Child or Guest Device only. */
  recordAnswer(english: string, correct: boolean): void;
  /** The latest Mock Test Result of each Word List that has one, keyed by list id. */
  mockTests: Record<string, MockTestResult>;
  /** Saves the Active List's Mock Test Result, replacing the last one. Kept on a Child Device only. */
  saveMockTestResult(total: number, wrong: string[]): void;
  /** Whether the server can't be reached right now; the device plays on from the last synced state and sends its progress later. */
  offline: boolean;
}

const FamilyContext = createContext<FamilyStore | null>(null);

/** Fewest Words a Word List needs to be the Active List. */
const MIN_ACTIVE_WORDS = 2;
/** Correct answers in a row that stop a Word being Tricky. */
const TRICKY_CLEARED = 2;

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
  const [guestProgress, setGuestProgress] = useState(() => transport.loadGuestProgress());
  const [practising, setPractising] = useState(false);

  const commit = (next: WordBankDelta) => {
    transport.saveWordBank(next);
    setDeviceDelta(next);
  };

  const [removed, setRemoved] = useState(false);

  const join = (next: Membership) => {
    transport.saveMembership(next);
    setMembership(next);
    setRemoved(false);
  };

  const leave = () => {
    transport.clearMembership();
    // Queued progress belongs to the Family this device just left.
    transport.saveProgressQueue([]);
    setMembership(null);
    setOffline(false);
  };

  const [offline, setOffline] = useState(false);
  /** A request that got no answer (no connection, or the server is down) is worth retrying later. */
  const unanswered = (e: unknown) => !(e instanceof FamilyError) || e.status === undefined || e.status >= 500;

  const sendProgressWrite = (code: string, write: ProgressWrite) => {
    switch (write.kind) {
      case "word": return transport.saveProgress(code, write.word, write.correctStreak);
      case "mockTest": {
        const { listId, ...result } = write;
        return transport.saveMockTestResult(code, listId, result);
      }
    }
  };

  const sending = useRef(false);
  /** Sends the Child Device's queued progress oldest first, one at a time, so the server keeps the order it was played in. */
  const sendQueuedProgress = async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      for (let next = transport.loadProgressQueue()[0]; next; next = transport.loadProgressQueue()[0]) {
        const current = transport.loadMembership();
        if (current?.state.role !== "child") return;
        try {
          await sendProgressWrite(current.code, next);
          setOffline(false);
        } catch (e) {
          if (leaveIfRemoved(e, current.code)) return;
          if (unanswered(e)) { setOffline(true); return; }
          // Any other refusal would repeat on every retry, so drop that write rather than block the rest.
        }
        // Only appends happen meanwhile, so the head is still the write just sent.
        transport.saveProgressQueue(transport.loadProgressQueue().slice(1));
      }
    } finally {
      sending.current = false;
    }
  };

  /** A 401 for this device's code means the codes were reset: the device is no longer in the Family. */
  const leaveIfRemoved = (e: unknown, code: string) => {
    if (!(e instanceof FamilyError && e.status === 401) || transport.loadMembership()?.code !== code) return false;
    leave();
    setRemoved(true);
    return true;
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
          if (current?.code !== code) return;
          // The Child Device is the one progress writer, so its own record wins over a read that may predate its writes.
          const own = state.role === "child" ? current.state : { progress: {}, mockTests: {} };
          join({ ...current, state: { ...state, progress: { ...state.progress, ...own.progress }, mockTests: { ...state.mockTests, ...own.mockTests } } });
          setOffline(false);
          void sendQueuedProgress();
        },
        // Any other failure (e.g. offline) keeps the last synced state.
        (e) => { if (!leaveIfRemoved(e, code) && unanswered(e)) setOffline(true); },
      );
    };
    refresh();
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
    };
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

  const progress: Progress = membership?.state.progress ?? guestProgress;
  const isTricky = (english: string) => (progress[wordKey(english)] ?? TRICKY_CLEARED) < TRICKY_CLEARED;
  const trickyWords = activeWords.filter((w) => isTricky(w.english));
  const trickyPractice = practising && trickyWords.length > 0;
  // Once none are left, a new Mistake doesn't restart Tricky Practice by itself.
  useEffect(() => { if (practising && trickyWords.length === 0) setPractising(false); }, [practising, trickyWords.length]);

  const recordAnswer = (english: string, correct: boolean) => {
    // Read the device's latest record, so two answers in quick succession both count.
    const current = transport.loadMembership();
    if (current?.state.role === "parent") return;
    const known = current ? current.state.progress : transport.loadGuestProgress();
    const key = wordKey(english);
    const streak = known[key];
    // A correct answer only counts toward clearing a Word that is still Tricky.
    if (correct && (streak === undefined || streak >= TRICKY_CLEARED)) return;
    const next = { ...known, [key]: correct ? (streak ?? 0) + 1 : 0 };
    if (!current) {
      transport.saveGuestProgress(next);
      setGuestProgress(next);
      return;
    }
    join({ ...current, state: { ...current.state, progress: next } });
    transport.saveProgressQueue([...transport.loadProgressQueue(), { kind: "word", word: key, correctStreak: next[key] }]);
    void sendQueuedProgress();
  };

  const saveMockTestResult = (total: number, wrong: string[]) => {
    const current = transport.loadMembership();
    const listId = current?.state.child.activeListId;
    if (current?.state.role !== "child" || !listId) return;
    const result = { score: total - wrong.length, total, wrong: wrong.map(wordKey) };
    join({ ...current, state: { ...current.state, mockTests: { ...current.state.mockTests, [listId]: { ...result, date: new Date().toISOString() } } } });
    transport.saveProgressQueue([...transport.loadProgressQueue(), { kind: "mockTest", listId, ...result }]);
    void sendQueuedProgress();
  };

  /** Sends a Parent write and keeps the Family state the server answers with. */
  const parentWrite = async (send: (code: string) => Promise<FamilyState>) => {
    if (membership?.state.role !== "parent") throw new FamilyError("רק מכשיר הורה יכול לשנות רשימות");
    let state: FamilyState;
    try {
      state = await send(membership.code);
    } catch (e) {
      if (leaveIfRemoved(e, membership.code)) return;
      throw e;
    }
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
    : { role: "guest", removed };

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
    resetCodes: () => parentWrite(async (code) => {
      const reset = await transport.resetCodes(code);
      // The old code is dead now, so switch to the new one before the answer is kept.
      join({ code: reset.parentCode, state: reset.state, shareCodes: { parent: reset.parentCode, child: reset.childCode } });
      return reset.state;
    }),
    leaveFamily: () => {
      leave();
      setRemoved(false);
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
      if (from === to) return;
      // A rename keeps the Word's progress; on a merge the lower count wins, so a Word Tricky under either name stays Tricky.
      if (membership) return parentWrite((code) => transport.renameProgress(code, from, to));
      const known = transport.loadGuestProgress();
      if (known[from] === undefined) return;
      const { [from]: moved, ...rest } = known;
      const next = { ...rest, [to]: Math.min(moved, known[to] ?? moved) };
      transport.saveGuestProgress(next);
      setGuestProgress(next);
    },
    deleteWord: async (english) => {
      const key = wordKey(english);
      await changeWordBank(deleteWord(builtInWords, delta, english), (keys) => keys.filter((k) => k !== key));
    },
    isTricky,
    trickyWords,
    trickyPractice,
    setTrickyPractice: setPractising,
    recordAnswer,
    mockTests: membership?.state.mockTests ?? {},
    saveMockTestResult,
    offline,
  };

  return <FamilyContext.Provider value={store}>{children}</FamilyContext.Provider>;
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error("useFamily must be inside FamilyProvider");
  return ctx;
}
