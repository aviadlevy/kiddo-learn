import { createContext, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import { VocabWord, vocabularyWords as builtInWords } from "@/data/learningData";
import { Child, ChildDraft, ChildState, DayTally, FamilyError, FamilyState, FamilyTransport, Game, Level, Membership, MockTestResult, Progress, ProgressWrite, WordList, WordListDraft, defaultPlayingChildId, newDeviceId } from "./transport";
import { playingChild, shownChild, stillPlaying, withChild } from "./children";
import { BankWord, WordBankDelta, addWords, deleteWord, editWord, fromFamilyWordBank, wordBank, wordWrites } from "./wordBank";
import { MIN_ACTIVE_WORDS, wordKey } from "./rules";
import { afterRead, answered, earnedPoints, isTricky as isTrickyIn, ownTotalsAfterRead, pointsTotal, queued, renamed, tallyAnswer, tallyMathAnswer, tallyMathRound, tallyRound } from "./progress";
import { localDate } from "./dates";
import { MATH_POINTS, answerPoints, mockTestPays } from "@/stickers/points";
import { canonicalCode } from "./codes";
import { activeListIdOf, canPickList, relisted, tooFewToActivate, wordsOf } from "./wordLists";

/** This device's place in a Family: a Guest Device, or a Parent or Play Device with the Family as last synced. */
export type DeviceFamily =
  /** `removed`: the Family rejected this device's code since the app opened (the codes were reset). */
  | { role: "guest"; removed: boolean }
  /** `role`: how the device acts now; a Parent Device a Child plays on (`parentDevice`) acts as a Play Device until the Parent holds to switch back. */
  | { role: "parent" | "child"; parentDevice: boolean; childNickname: string; shareCodes: Membership["shareCodes"] };

interface FamilyStore {
  family: DeviceFamily;
  /** Creates a Family whose first Child is `firstChild`, and makes this device its first Parent Device. Throws FamilyError if the server refuses. */
  createFamily(firstChild: ChildDraft): Promise<void>;
  /** The Family's Children, the first Child first, as last synced. Empty on a Guest Device. */
  children: Child[];
  /** Adds a Child, on All Words and unlocked. Parent Device only; throws FamilyError if refused. */
  addChild(draft: ChildDraft): Promise<void>;
  /** Renames a Child and sets their emoji and Grade. Parent Device only. */
  updateChild(childId: string, draft: ChildDraft): Promise<void>;
  /** Deletes a Child with their progress, Mock Test history and Daily Activity; never the last Child. Parent Device only. */
  removeChild(childId: string): Promise<void>;
  /** The Child playing on this device, or null: on a Play Device that must ask who's playing, on a Parent Device while the Parent uses it, and on a Guest Device. */
  playingChild: Child | null;
  /** Makes the Child `childId` of this Family the Playing Child, kept on the device; null (Parent Device only) hands it back to the Parent. */
  playAs(childId: string | null): void;
  /** The Playing Child's Difficulty on this device (easy until they pick one), or null with no Playing Child. */
  childDifficulty: Level | null;
  /** Sets the Playing Child's Difficulty, kept on this device only. Only with a Playing Child. */
  setChildDifficulty(level: Level): void;
  /** Joins this Guest Device to a Family with a Parent Code or Play Code. Throws FamilyError for an unknown code, or if the device is already in a Family. */
  joinFamily(code: string): Promise<void>;
  /** Replaces both codes, so every other device is removed; this device keeps the new ones to show. Parent Device only. */
  resetCodes(): Promise<void>;
  /** Forgets this device's membership, making it a Guest Device again. The server is unchanged. */
  leaveFamily(): void;
  /** The Word Bank: built-in Words with Parent edits, plus Parent-added Words. */
  words: BankWord[];
  /** The Family's Word Lists, as last synced. Empty on a Guest Device. */
  wordLists: WordList[];
  /** The Active List, or null for All Words. While a Child plays and it isn't locked, the list they picked. */
  activeList: WordList | null;
  /** Words the Word Games play: the Active List's Words found in the Word Bank, or All Words. */
  activeWords: BankWord[];
  /** Whether the Active List is a Locked List, so the Child can't pick another. */
  listLocked: boolean;
  /** Whether this device may pick its own Active List: while a Child plays on it and their Active List isn't locked. */
  canPickList: boolean;
  /** Makes a Word List (or All Words, for null) the shown Child's Active List on this device only; kept on the device per Child. Only when `canPickList`. */
  pickList(id: string | null): void;
  /** Creates a Word List, or saves the one with `id`. Parent Device only; throws FamilyError if refused. */
  saveWordList(draft: WordListDraft, id?: string): Promise<void>;
  /** Deletes a Word List; deleting the Active List falls back to All Words. Parent Device only. */
  deleteWordList(id: string): Promise<void>;
  /** Makes a Word List (or All Words, for null) the Child's Active List, locking or unlocking it if `locked` is given. Needs at least 2 Words. Parent Device only. */
  setActiveList(childId: string, id: string | null, locked?: boolean): Promise<void>;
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
  /**
   * Reports a Word Game answer about one Word, played at `level`: a Mistake, or a correct answer, earning `points` Sticker Points.
   * Recorded for a Playing Child or on a Guest Device only; for a Playing Child also counted in Daily Activity.
   */
  recordAnswer(english: string, correct: boolean, level: Level, points?: number): void;
  /** Reports a finished round of `game` (or a step of one), counted in the Playing Child's Daily Activity, earning `points` Sticker Points. */
  recordRound(game: Game, points?: number): void;
  /** Reports a Math answer on the Topic `topicId` (its first try at an Exercise), counted in the Playing Child's Daily Activity; a right one earns MATH_POINTS Sticker Points. */
  recordMathAnswer(topicId: string, correct: boolean): void;
  /**
   * Reports a finished Math round of a Topic, or a Clock Lesson visit, by its id; counted in the Playing Child's Daily Activity.
   * The local day's first one of `id` on this device earns `firstOfDayPoints` Sticker Points.
   */
  recordMathRound(id: string, firstOfDayPoints?: number): void;
  /** The latest Mock Test Result of each Word List that has one, keyed by list id. */
  mockTests: Record<string, MockTestResult>;
  /** Every Child's record and progress, the first Child first; on a Parent Device also their Mock Test history and Daily Activity. Empty on a Guest Device. */
  childStates: ChildState[];
  /**
   * Saves the Mock Test Result of the Word List `listId`, taken at `level`, as its latest, and counts a Mock Test round. Kept for a Playing Child only.
   * Pays Sticker Points for its correct Words only if it is the local day's first finished run on that list.
   */
  saveMockTestResult(listId: string, total: number, wrong: string[], level: Level): void;
  /** Whether the server can't be reached right now; the device plays on from the last synced state and sends its progress later. */
  offline: boolean;
  /**
   * The Playing Child's Stickers: their Sticker Points over every device, and the Stickers they earned on this device and haven't seen yet,
   * by their place in the Child's count. Null where nothing is recorded (a Guest Device, or a Parent Device with no Child playing).
   */
  stickers: { childId: string; points: number; unseen: number[] } | null;
  /** The Playing Child saw their first unseen Sticker. */
  stickerSeen(): void;
}

const FamilyContext = createContext<FamilyStore | null>(null);

/** Least time between two sends of a day's tally: KV takes about one write per second to an item, and a free account 1000 writes a day. */
const ACTIVITY_EVERY_MS = 60_000;
/** Least time between two tallies even when the app goes to the background and sends what it held back. */
const ACTIVITY_FLUSH_GAP_MS = 2_000;

export function FamilyProvider({ transport, activityEveryMs = ACTIVITY_EVERY_MS, children }: { transport: FamilyTransport; activityEveryMs?: number; children: ReactNode }) {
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

  const join = (joined: Membership) => {
    // A membership without Difficulties is a new one: its Children start at easy; one without a device id gets one.
    const next = stillPlaying({ ...joined, difficulties: joined.difficulties ?? {}, deviceId: joined.deviceId ?? newDeviceId() });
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

  const sendProgressWrite = ({ code, deviceId }: Membership, write: ProgressWrite) => {
    switch (write.kind) {
      case "word": return transport.saveProgress(code, write.childId, write.word, write.correctStreak);
      case "mockTest": {
        const { kind: _, childId, listId, ...result } = write;
        return transport.saveMockTestResult(code, childId, listId, result);
      }
      case "activity": {
        const { kind: _, childId, ...tally } = write;
        return transport.saveActivity(code, childId, deviceId, tally);
      }
    }
  };

  const sending = useRef(false);
  /** Writes the server accepted while a Family read was under way, which that read may not include yet. */
  const sentDuringRead = useRef<ProgressWrite[]>([]);
  const readsUnderWay = useRef(0);
  const lastTallySent = useRef(-Infinity);
  /** Reads the Family again now, e.g. after a write found its item already deleted on another device. */
  const refreshFamily = useRef<() => void>(() => {});
  const tallyTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(tallyTimer.current), []);
  /**
   * Sends the device's queued progress oldest first, one at a time, so the server keeps the order it was played in.
   * A day's tally is held back until `activityEveryMs` after the last one sent (less when `flush`): it carries the day's whole totals, so a later send loses nothing.
   */
  const sendQueuedProgress = async (flush = false) => {
    if (sending.current) return;
    sending.current = true;
    try {
      for (;;) {
        const wait = lastTallySent.current + (flush ? Math.min(ACTIVITY_FLUSH_GAP_MS, activityEveryMs) : activityEveryMs) - Date.now();
        const queue = transport.loadProgressQueue();
        const next = queue.find((w) => w.kind !== "activity" || wait <= 0);
        if (!next) {
          if (queue.length && !tallyTimer.current) tallyTimer.current = setTimeout(() => { tallyTimer.current = undefined; void sendQueuedProgress(flush); }, wait);
          return;
        }
        const current = transport.loadMembership();
        if (!current) return;
        try {
          await sendProgressWrite(current, next);
          if (next.kind === "activity") lastTallySent.current = Date.now();
          if (readsUnderWay.current > 0) sentDuringRead.current.push(next);
          setOffline(false);
        } catch (e) {
          if (leaveIfRemoved(e, current.code)) return;
          if (unanswered(e)) { setOffline(true); return; }
          // Any other refusal would repeat on every retry, so drop that write rather than block the rest.
        }
        // Meanwhile writes are only appended, or a newer day's tally replaces its queued one in place: drop the write just sent only if it is still there unchanged.
        const after = transport.loadProgressQueue();
        const at = after.findIndex((w) => JSON.stringify(w) === JSON.stringify(next));
        if (at >= 0) transport.saveProgressQueue(after.filter((_, i) => i !== at));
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
    let closed = false;
    const refresh = () => {
      const sentBefore = sentDuringRead.current.length;
      readsUnderWay.current++;
      transport.readFamily(code).then(
        (state) => {
          const current = transport.loadMembership();
          // Ignore a late answer once the app closed, or for a code this device has since replaced.
          if (closed || current?.code !== code) return;
          const unconfirmed = [...sentDuringRead.current.slice(sentBefore), ...transport.loadProgressQueue()];
          const read = { ...current, state: afterRead(state, current.state, unconfirmed) };
          join({ ...read, ownCorrectTotals: ownTotalsAfterRead(read) });
          setOffline(false);
          void sendQueuedProgress();
        },
        // Any other failure (e.g. offline) keeps the last synced state.
        (e) => { if (!leaveIfRemoved(e, code) && unanswered(e)) setOffline(true); },
      ).finally(() => {
        if (--readsUnderWay.current === 0) sentDuringRead.current = [];
      });
    };
    refresh();
    refreshFamily.current = refresh;
    // Going to the background sends the tally held back, so the Parent needn't wait for the Child's next session.
    const onVisible = () => (document.visibilityState === "visible" ? refresh() : void sendQueuedProgress(true));
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
    };
  }, [code, transport]);

  const wordLists = membership?.state.lists ?? [];
  const activeListId = membership && activeListIdOf(membership);
  const activeList = wordLists.find((l) => l.id === activeListId) ?? null;
  // Tricky Practice belongs to the list and the Child it started on.
  useEffect(() => setPractising(false), [activeList?.id, membership?.playingChildId]);
  const activeWords = useMemo(() => wordsOf(activeList, words), [activeList, words]);

  const shown = membership && shownChild(membership);
  const playingId = membership && playingChild(membership)?.child.id;
  const progress: Progress = shown?.progress ?? guestProgress;
  const isTricky = (english: string) => isTrickyIn(progress, english);
  const trickyWords = activeWords.filter((w) => isTricky(w.english));
  const trickyPractice = practising && trickyWords.length > 0;
  // Once none are left, a new Mistake doesn't restart Tricky Practice by itself.
  useEffect(() => { if (practising && trickyWords.length === 0) setPractising(false); }, [practising, trickyWords.length]);

  const saveGuestProgress = (next: Progress) => {
    transport.saveGuestProgress(next);
    setGuestProgress(next);
  };

  /** Keeps the Playing Child's progress on the device, queues the writes that record it on the server, and starts sending. */
  const enqueue = (next: Membership, ...writes: ProgressWrite[]) => {
    join(next);
    transport.saveProgressQueue(writes.reduce(queued, transport.loadProgressQueue()));
    void sendQueuedProgress();
  };

  /** The device's membership with the Child `childId`'s tally of today counted by `count`, and the write that sends their day's whole tally. */
  const tallied = (current: Membership, childId: string, count: (tally: DayTally | undefined, date: string) => DayTally) => {
    const tally = count(current.tallies?.[childId], localDate());
    const correctTotal = current.ownCorrectTotals?.[childId] ?? 0;
    return [{ ...current, tallies: { ...current.tallies, [childId]: tally } }, { childId, kind: "activity" as const, ...tally, correctTotal }] as const;
  };

  /** The device's latest membership and its Playing Child, or null where nothing is recorded (a Guest Device, or a Parent Device with no Child playing). */
  const playing = () => {
    // Read the device's latest record, so two answers in quick succession both count.
    const current = transport.loadMembership();
    const child = current && playingChild(current);
    return current && child ? { current, child } : null;
  };

  /** Counts `count` in the Playing Child's tally of today, and `points` toward Stickers; nothing where no Child is playing. */
  const recordTally = (count: (tally: DayTally | undefined, date: string) => DayTally, points = 0) => {
    const device = playing();
    if (!device) return;
    const childId = device.child.child.id;
    enqueue(...tallied(earnedPoints(device.current, childId, points), childId, count));
  };

  const recordAnswer = (english: string, correct: boolean, level: Level, points = 0) => {
    if (!transport.loadMembership()) {
      const next = answered(transport.loadGuestProgress(), english, correct);
      return next && saveGuestProgress(next);
    }
    const device = playing();
    if (!device) return;
    const { child } = device;
    const childId = child.child.id;
    const current = earnedPoints(device.current, childId, points);
    const next = answered(child.progress, english, correct);
    // Every answer counts in Daily Activity, even a correct one that leaves the Word's progress as it was.
    const [counted, tallyWrite] = tallied(current, childId, (tally, date) => tallyAnswer(tally, date, level, english, correct));
    if (!next) return enqueue(counted, tallyWrite);
    const key = wordKey(english);
    enqueue(
      { ...counted, state: withChild(counted.state, childId, (c) => ({ ...c, progress: next })) },
      { childId, kind: "word", word: key, correctStreak: next[key] },
      tallyWrite,
    );
  };

  const recordRound = (game: Game, points = 0) => recordTally((tally, date) => tallyRound(tally, date, game), points);

  const recordMathAnswer = (topicId: string, correct: boolean) => recordTally((tally, date) => tallyMathAnswer(tally, date, topicId, correct), correct ? MATH_POINTS : 0);
  const recordMathRound = (id: string, firstOfDayPoints = 0) => {
    const device = playing();
    const today = device?.current.tallies?.[device.child.child.id];
    // shortcut: a Play Device reads no summed Daily Activity, so "first of the day" is per device; read the Family's if a Child often plays on several devices.
    const first = !(today?.date === localDate() && today.math?.rounds[id]);
    recordTally((tally, date) => tallyMathRound(tally, date, id), first ? firstOfDayPoints : 0);
  };

  const saveMockTestResult = (listId: string, total: number, wrong: string[], level: Level) => {
    const device = playing();
    if (!device) return;
    const childId = device.child.child.id;
    const result = { score: total - wrong.length, total, wrong: wrong.map(wordKey) };
    const points = mockTestPays(device.child.mockTests[listId], localDate()) ? result.score * answerPoints(level) : 0;
    const [counted, tallyWrite] = tallied(earnedPoints(device.current, childId, points), childId, (tally, date) => tallyRound(tally, date, "mockTest"));
    const latest = { ...result, date: new Date().toISOString() };
    enqueue(
      { ...counted, state: withChild(counted.state, childId, (c) => ({ ...c, mockTests: { ...c.mockTests, [listId]: latest } })) },
      tallyWrite,
      { childId, kind: "mockTest", listId, ...result },
    );
  };

  /** Sends a Parent write and keeps the Family state the server answers with. */
  const parentWrite = async (send: (code: string) => Promise<FamilyState>) => {
    if (membership?.state.role !== "parent") throw new FamilyError("רק מכשיר הורה יכול לשנות רשימות");
    let state: FamilyState;
    try {
      state = await send(membership.code);
    } catch (e) {
      if (leaveIfRemoved(e, membership.code)) return;
      // Another device deleted what this one changed: drop it here too, then say so.
      if (e instanceof FamilyError && e.status === 404) refreshFamily.current();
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
    for (const { list, words: keys } of relisted(wordLists, relist)) {
      await parentWrite((code) => transport.saveWordList(code, { name: list.name, testDate: list.testDate, words: keys }, list.id));
    }
    for (const write of wordWrites(delta, next)) await parentWrite((code) => transport.writeWord(code, write));
  };

  const family: DeviceFamily = membership
    ? {
        // A Parent Device whose Playing Child was removed still acts as a Play Device, with nobody picked yet.
        role: membership.playingChildId !== null ? "child" : membership.state.role,
        parentDevice: membership.state.role === "parent",
        childNickname: shownChild(membership).child.nickname,
        shareCodes: membership.shareCodes,
      }
    : { role: "guest", removed };

  const store: FamilyStore = {
    family,
    createFamily: async (firstChild) => {
      const created = await transport.createFamily(firstChild);
      join({ code: created.parentCode, state: created.state, playingChildId: null, shareCodes: { parent: created.parentCode, child: created.childCode } });
    },
    joinFamily: async (typedCode) => {
      // Joining again would drop this device's codes; the Play Code may exist nowhere else.
      if (membership) throw new FamilyError("המכשיר הזה כבר במשפחה");
      const code = canonicalCode(typedCode);
      const state = await transport.readFamily(code);
      join({ code, state, playingChildId: defaultPlayingChildId(state), shareCodes: state.role === "parent" ? { parent: code } : {} });
    },
    resetCodes: () => parentWrite(async (code) => {
      const reset = await transport.resetCodes(code);
      // The old code is dead now, so switch to the new one before the answer is kept.
      join({ code: reset.parentCode, state: reset.state, playingChildId: membership?.playingChildId ?? null, shareCodes: { parent: reset.parentCode, child: reset.childCode } });
      return reset.state;
    }),
    leaveFamily: () => {
      leave();
      setRemoved(false);
    },
    children: membership?.state.children.map((c) => c.child) ?? [],
    addChild: (draft) => parentWrite((code) => transport.addChild(code, draft)),
    updateChild: (childId, draft) => parentWrite((code) => transport.updateChild(code, childId, draft)),
    removeChild: (childId) => parentWrite((code) => transport.removeChild(code, childId)),
    playingChild: (membership && playingChild(membership)?.child) ?? null,
    playAs: (childId) => {
      const current = transport.loadMembership();
      const known = childId === null ? current?.state.role === "parent" : current?.state.children.some((c) => c.child.id === childId);
      if (current && known) join({ ...current, playingChildId: childId });
    },
    childDifficulty: membership && playingChild(membership) ? membership.difficulties?.[membership.playingChildId!] ?? "easy" : null,
    setChildDifficulty: (level) => {
      const current = transport.loadMembership();
      const id = current && playingChild(current)?.child.id;
      if (id) join({ ...current, difficulties: { ...current.difficulties, [id]: level } });
    },
    words,
    wordLists,
    activeList,
    activeWords,
    listLocked: shown?.child.listLocked ?? false,
    canPickList: !!membership && canPickList(membership),
    pickList: (id) => {
      const current = transport.loadMembership();
      if (current && canPickList(current)) join({ ...current, listPicks: { ...current.listPicks, [shownChild(current).child.id]: id } });
    },
    saveWordList: (draft, id) => parentWrite((code) => transport.saveWordList(code, draft, id)),
    deleteWordList: (id) => parentWrite((code) => transport.deleteWordList(code, id)),
    setActiveList: (childId, id, locked) => {
      const list = wordLists.find((l) => l.id === id);
      if (list && tooFewToActivate(list)) return Promise.reject(new FamilyError(`רשימה פעילה צריכה לפחות ${MIN_ACTIVE_WORDS} מילים`));
      return parentWrite((code) => transport.setActiveList(code, childId, id, locked));
    },
    addWords: async (newWords) => changeWordBank(addWords(builtInWords, delta, newWords)),
    editWord: async (previousEnglish, word) => {
      const [from, to] = [wordKey(previousEnglish), wordKey(word.english)];
      await changeWordBank(editWord(builtInWords, delta, previousEnglish, word), (keys) => keys.map((k) => (k === from ? to : k)));
      if (from === to) return;
      // A rename keeps the Word's progress; on a merge the lower count wins, so a Word Tricky under either name stays Tricky.
      if (membership) return parentWrite((code) => transport.moveProgress(code, from, to));
      const next = renamed(transport.loadGuestProgress(), from, to);
      if (next) saveGuestProgress(next);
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
    recordRound,
    recordMathAnswer,
    recordMathRound,
    mockTests: shown?.mockTests ?? {},
    childStates: membership?.state.children ?? [],
    saveMockTestResult,
    offline,
    stickers: membership && playingId ? { childId: playingId, points: pointsTotal(membership, playingId), unseen: membership.unseenStickers?.[playingId] ?? [] } : null,
    stickerSeen: () => {
      const current = transport.loadMembership();
      const id = current && playingChild(current)?.child.id;
      if (id) join({ ...current, unseenStickers: { ...current.unseenStickers, [id]: (current.unseenStickers?.[id] ?? []).slice(1) } });
    },
  };

  return <FamilyContext.Provider value={store}>{children}</FamilyContext.Provider>;
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error("useFamily must be inside FamilyProvider");
  return ctx;
}
