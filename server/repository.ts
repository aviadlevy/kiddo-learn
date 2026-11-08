/** Where a Family's records live in Workers KV, and the only code that reads or writes them. */
import type { Child, FamilyWordBank, KV, MockTestResult, Progress, Word, WordKind, WordList } from "./types";

/** A Family's own record: its code hashes and its Children. Never sent to a device. */
export interface FamilyRecord {
  id: string;
  parentCodeHash: string;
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
  // Before Mock Test history: the list's latest result only. Still read for lists with no history yet.
  private mockTestKey = (childId: string, listId: string) => this.key("child", childId, "mocktest", listId);
  /** Every kept Mock Test Result of a list, oldest first; the last is the latest. */
  private mockHistoryKey = (childId: string, listId: string) => this.key("child", childId, "mocktests", listId);

  async readChild(childId: string): Promise<Child> {
    const child = await readRecord<Partial<Child>>(this.kv, this.childKey(childId));
    if (!child?.id || !child.nickname) throw new Error("Family has no Child record");
    return { id: child.id, nickname: child.nickname, activeListId: child.activeListId ?? null, listLocked: child.listLocked === true };
  }

  writeChild(child: Child) {
    return this.kv.put(this.childKey(child.id), JSON.stringify(child));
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

  // shortcut: the index is read-modify-write; the Child Device writes progress one at a time, so only a Parent's rename at the same instant can drop an update.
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

  private readMockTestHistoryOf(childId: string, listId: string) {
    return readRecord<MockTestResult[]>(this.kv, this.mockHistoryKey(childId, listId));
  }

  // shortcut: read-modify-write; fine while the Child Device is the one writer and sends one write at a time.
  /** Appends a result to the list's history, keeping the newest `keep`. */
  async writeMockTest(childId: string, listId: string, result: MockTestResult, keep: number) {
    const history = (await this.readMockTestHistoryOf(childId, listId)) ?? [];
    await this.kv.put(this.mockHistoryKey(childId, listId), JSON.stringify([...history, result].slice(-keep)));
  }

  async deleteMockTest(childId: string, listId: string) {
    await this.kv.delete(this.mockHistoryKey(childId, listId));
    await this.kv.delete(this.mockTestKey(childId, listId));
  }

  /** Each list's kept Mock Test Results, oldest first; a list saved before history began has only its latest. */
  async readMockTests(childId: string, lists: WordList[]): Promise<Record<string, MockTestResult[]>> {
    const histories = await Promise.all(lists.map(async (l) => {
      const history = await this.readMockTestHistoryOf(childId, l.id);
      if (history?.length) return history;
      // shortcut: a list with no history costs a second read; only lists from before history began, so the 1000-operation budget holds in practice.
      const latest = await readRecord<MockTestResult>(this.kv, this.mockTestKey(childId, l.id));
      return latest ? [latest] : [];
    }));
    return Object.fromEntries(lists.flatMap((l, i) => (histories[i].length ? [[l.id, histories[i]]] : [])));
  }
}
