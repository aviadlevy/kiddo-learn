/** Where a Family's records live in Workers KV, and the only code that reads or writes them. */
import { DEFAULT_CHILD_EMOJI } from "./types";
import { addTally, emptyMath, isGrade } from "../src/family/rules";
import { requireRoom } from "./validation";
import type { Child, DailyActivity, FamilyWordBank, KV, Level, LevelTally, MockTestResult, Progress, Word, WordKind, WordList } from "./types";

/** A Family's own record: its code hashes and its Children. Never sent to a device. */
export interface FamilyRecord {
  id: string;
  parentCodeHash: string;
  /** The Play Code's hash; the old name stays for saved-data compatibility. */
  childCodeHash: string;
  codeVersion: number;
  childIds: string[];
}

const familyKey = (id: string) => `family:${id}`;

async function readRecord<T>(kv: KV, key: string): Promise<T | null> {
  const raw = await kv.get(key);
  return raw === null ? null : (JSON.parse(raw) as T);
}

export const readFamilyRecord = (kv: KV, id: string) => readRecord<FamilyRecord>(kv, familyKey(id));
export const writeFamilyRecord = (kv: KV, family: FamilyRecord) => kv.put(familyKey(family.id), JSON.stringify(family));

/** The device a Daily Activity write without a device id came from: an app or a queued write from before devices were told apart. */
export const LEGACY_DEVICE = "legacy";

const isDailyActivity = (day: object): day is DailyActivity => "rounds" in day && "mistakes" in day;

/** Several devices' tallies for one day as one tally. */
function sumActivity(tallies: DailyActivity[]): DailyActivity {
  const add = (into: Record<string, number>, from: Record<string, number | undefined>) => {
    for (const [k, n] of Object.entries(from)) into[k] = (into[k] ?? 0) + (n ?? 0);
  };
  const sum: DailyActivity = { levels: {}, rounds: {}, mistakes: {} };
  for (const t of tallies) {
    for (const [level, tally] of Object.entries(t.levels) as [Level, LevelTally][]) {
      sum.levels[level] = addTally(sum.levels[level], tally);
    }
    add(sum.rounds, t.rounds);
    add(sum.mistakes, t.mistakes);
    if (t.math) {
      const math = (sum.math ??= emptyMath());
      for (const [id, tally] of Object.entries(t.math.topics)) math.topics[id] = addTally(math.topics[id], tally);
      add(math.rounds, t.math.rounds);
    }
  }
  return sum;
}

/** One Family's data: its Child, Word Lists, Word Bank and the Child's progress, each kept as its own KV item. */
export class FamilyRepository {
  constructor(private readonly kv: KV, private readonly familyId: string) {}

  private key(...parts: string[]) {
    return [`family:${this.familyId}`, ...parts].join(":");
  }

  private childKey = (childId: string) => this.key("child", childId);
  /** The ids of the Family's Word Lists, in creation order. */
  private listIndexKey = () => this.key("lists");
  private listKey = (listId: string) => this.key("list", listId);
  /** The `kind:key` ids of the Family's Word Bank entries. */
  private wordIndexKey = () => this.key("words");
  private wordItemKey = (id: string) => this.key("word", id);
  /** The Words the Child has progress on: KV can't list keys cheaply, so the index names them. */
  private progressIndexKey = (childId: string) => this.key("child", childId, "progressIndex");
  // One item per Word, so each answer is its own last-save-wins write.
  private progressKey = (childId: string, word: string) => this.key("child", childId, "progress", word);
  // One item per list holding its Mock Test history, so a Family read costs one operation per list as before.
  private mockTestKey = (childId: string, listId: string) => this.key("child", childId, "mocktest", listId);
  // One item for all kept days, so a Family read costs one operation for them.
  private activityKey = (childId: string) => this.key("child", childId, "activity");
  // Apart from Daily Activity, since it is never pruned and both codes read it.
  private correctTotalsKey = (childId: string) => this.key("child", childId, "correct");

  async readChild(childId: string): Promise<Child> {
    const child = await readRecord<Partial<Child>>(this.kv, this.childKey(childId));
    if (!child?.id || !child.nickname) throw new Error("Family has no Child record");
    return { id: child.id, nickname: child.nickname, emoji: child.emoji || DEFAULT_CHILD_EMOJI, ...(isGrade(child.grade) && { grade: child.grade }), activeListId: child.activeListId ?? null, listLocked: child.listLocked === true };
  }

  writeChild(child: Child) {
    return this.kv.put(this.childKey(child.id), JSON.stringify(child));
  }

  /** Deletes everything kept for the Child: their record, progress, Mock Test history on each of `listIds`, and Daily Activity. */
  async deleteChild(childId: string, listIds: string[]) {
    const words = await this.readProgressIndex(childId);
    await Promise.all([
      ...words.map((w) => this.kv.delete(this.progressKey(childId, w))),
      ...listIds.map((l) => this.deleteMockTest(childId, l)),
      this.kv.delete(this.activityKey(childId)),
      this.kv.delete(this.correctTotalsKey(childId)),
    ]);
    await this.kv.delete(this.progressIndexKey(childId));
    await this.kv.delete(this.childKey(childId));
  }

  // Families created before Word Lists have no index yet: that means no lists.
  async readListIndex() {
    return (await readRecord<string[]>(this.kv, this.listIndexKey())) ?? [];
  }

  writeListIndex(ids: string[]) {
    return this.kv.put(this.listIndexKey(), JSON.stringify(ids));
  }

  readList(id: string) {
    return readRecord<WordList>(this.kv, this.listKey(id));
  }

  writeList(list: WordList) {
    return this.kv.put(this.listKey(list.id), JSON.stringify(list));
  }

  deleteList(id: string) {
    return this.kv.delete(this.listKey(id));
  }

  async readLists(): Promise<WordList[]> {
    const ids = await this.readListIndex();
    const lists = await Promise.all(ids.map((id) => this.readList(id)));
    return lists
      .filter((l): l is WordList => l !== null)
      .map((l) => ({ id: l.id, name: l.name, testDate: l.testDate, words: l.words, updatedAt: l.updatedAt }));
  }

  // Families created before Word Bank sync have no index yet: that means no Parent changes.
  async readWordIndex() {
    return (await readRecord<string[]>(this.kv, this.wordIndexKey())) ?? [];
  }

  writeWordIndex(ids: string[]) {
    return this.kv.put(this.wordIndexKey(), JSON.stringify(ids));
  }

  readWord(id: string) {
    return readRecord<Word>(this.kv, this.wordItemKey(id));
  }

  writeWord(id: string, word: Word) {
    return this.kv.put(this.wordItemKey(id), JSON.stringify(word));
  }

  deleteWord(id: string) {
    return this.kv.delete(this.wordItemKey(id));
  }

  async readWordBank(): Promise<FamilyWordBank> {
    const ids = await this.readWordIndex();
    const words = await Promise.all(ids.map((id) => this.readWord(id)));
    const wordBank: FamilyWordBank = { added: {}, edits: {} };
    ids.forEach((id, i) => {
      const word = words[i];
      const split = id.indexOf(":");
      if (word) wordBank[id.slice(0, split) as WordKind][id.slice(split + 1)] = word;
    });
    return wordBank;
  }

  readStreak(childId: string, word: string) {
    return readRecord<number>(this.kv, this.progressKey(childId, word));
  }

  async readProgressIndex(childId: string) {
    return (await readRecord<string[]>(this.kv, this.progressIndexKey(childId))) ?? [];
  }

  // shortcut: the index is read-modify-write; the device a Child plays on writes progress one at a time, so only a Parent's rename at the same instant can drop an update.
  async writeStreak(childId: string, word: string, streak: number) {
    await this.kv.put(this.progressKey(childId, word), JSON.stringify(streak));
    const index = await this.readProgressIndex(childId);
    if (!index.includes(word)) await this.kv.put(this.progressIndexKey(childId), JSON.stringify([...index, word]));
  }

  async deleteStreak(childId: string, word: string) {
    const index = await this.readProgressIndex(childId);
    await this.kv.put(this.progressIndexKey(childId), JSON.stringify(index.filter((w) => w !== word)));
    await this.kv.delete(this.progressKey(childId, word));
  }

  /** The Child's progress on every Word, in or out of a Word List: Mistakes are recorded on the Word. */
  async readProgress(childId: string): Promise<Progress> {
    const words = await this.readProgressIndex(childId);
    const streaks = await Promise.all(words.map((w) => this.readStreak(childId, w)));
    return Object.fromEntries(words.flatMap((w, i) => (typeof streaks[i] === "number" ? [[w, streaks[i]]] : [])));
  }

  /** The list's kept results, oldest first. An item saved before history began holds one result rather than a list. */
  private async readMockTestHistory(childId: string, listId: string): Promise<MockTestResult[]> {
    const saved = await readRecord<MockTestResult | MockTestResult[]>(this.kv, this.mockTestKey(childId, listId));
    return saved === null ? [] : Array.isArray(saved) ? saved : [saved];
  }

  // Read-modify-write is safe: the device a Child plays on is the one writer and sends one write at a time.
  /** Appends a result to the list's history, keeping the newest `keep`. */
  async writeMockTest(childId: string, listId: string, result: MockTestResult, keep: number) {
    const history = await this.readMockTestHistory(childId, listId);
    await this.kv.put(this.mockTestKey(childId, listId), JSON.stringify([...history, result].slice(-keep)));
  }

  deleteMockTest(childId: string, listId: string) {
    return this.kv.delete(this.mockTestKey(childId, listId));
  }

  /** Each kept day's tally from every device, keyed by local date then device id. A day kept before devices were told apart is one legacy device's. */
  private async readDeviceActivity(childId: string): Promise<Record<string, Record<string, DailyActivity>>> {
    const days = (await readRecord<Record<string, DailyActivity | Record<string, DailyActivity>>>(this.kv, this.activityKey(childId))) ?? {};
    return Object.fromEntries(Object.entries(days).map(([date, day]) => [date, isDailyActivity(day) ? { [LEGACY_DEVICE]: day } : day]));
  }

  /** The Child's kept Daily Activity, keyed by local date: each day summed over the devices the Child played on. */
  async readActivity(childId: string): Promise<Record<string, DailyActivity>> {
    const days = await this.readDeviceActivity(childId);
    return Object.fromEntries(Object.entries(days).map(([date, devices]) => [date, sumActivity(Object.values(devices))]));
  }

  // Read-modify-write: a Child plays on one device at a time, and each device sends one write at a time.
  /** Sets one device's whole tally for a Child's day, so a resend replaces rather than adds; keeps the newest `keep` days by date. */
  async writeActivity(childId: string, date: string, deviceId: string, activity: DailyActivity, keep: number) {
    const days = await this.readDeviceActivity(childId);
    const kept = Object.entries({ ...days, [date]: { ...days[date], [deviceId]: activity } }).sort(([a], [b]) => a.localeCompare(b)).slice(-keep);
    await this.kv.put(this.activityKey(childId), JSON.stringify(Object.fromEntries(kept)));
  }

  /** Each device's running total of the Child's correct answers, keyed by device id. */
  async readCorrectTotals(childId: string): Promise<Record<string, number>> {
    return (await readRecord<Record<string, number>>(this.kv, this.correctTotalsKey(childId))) ?? {};
  }

  // shortcut: read-modify-write, as for Daily Activity; two devices sending at the same instant can drop one's update until its next send.
  /** Raises the device's total; it never goes down, so a late or repeated send can't take Stickers away. A new device needs room under `maxDevices`. */
  async writeCorrectTotal(childId: string, deviceId: string, total: number, maxDevices: number) {
    const totals = await this.readCorrectTotals(childId);
    if (!(deviceId in totals)) requireRoom(Object.keys(totals).length, maxDevices, "devices per Child");
    if (total > (totals[deviceId] ?? 0)) await this.kv.put(this.correctTotalsKey(childId), JSON.stringify({ ...totals, [deviceId]: total }));
  }

  /** Each list's kept Mock Test Results, oldest first, for the lists that have any. */
  async readMockTests(childId: string, lists: WordList[]): Promise<Record<string, MockTestResult[]>> {
    const histories = await Promise.all(lists.map((l) => this.readMockTestHistory(childId, l.id)));
    return Object.fromEntries(lists.flatMap((l, i) => (histories[i].length ? [[l.id, histories[i]]] : [])));
  }
}
