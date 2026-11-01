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
  // One item per Word, so each answer is its own last-save-wins write.
  private progressKey = (childId: string, word: string) => this.key("child", childId, "progress", word);
  // Latest only: each Mock Test replaces the list's previous result.
  private mockTestKey = (childId: string, listId: string) => this.key("child", childId, "mocktest", listId);

  async readChild(childId: string): Promise<Child> {
    const child = await readRecord<Partial<Child>>(this.kv, this.childKey(childId));
    if (!child?.id || !child.nickname) throw new Error("Family has no Child record");
    return { id: child.id, nickname: child.nickname, activeListId: child.activeListId ?? null };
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

  writeWord(id: string, word: Word) {
    return this.kv.put(this.wordItemKey(id), JSON.stringify(word));
  }

  deleteWord(id: string) {
    return this.kv.delete(this.wordItemKey(id));
  }

  async readWordBank(): Promise<FamilyWordBank> {
    const ids = await this.readWordIndex();
    const words = await Promise.all(ids.map((id) => readRecord<Word>(this.kv, this.wordItemKey(id))));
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

  writeStreak(childId: string, word: string, streak: number) {
    return this.kv.put(this.progressKey(childId, word), JSON.stringify(streak));
  }

  deleteStreak(childId: string, word: string) {
    return this.kv.delete(this.progressKey(childId, word));
  }

  // KV can't list keys cheaply, so progress is read for the Words in Word Lists: the only ones a Parent or Tricky Practice sees.
  async readProgress(childId: string, lists: WordList[]): Promise<Progress> {
    const words = [...new Set(lists.flatMap((l) => l.words))];
    const streaks = await Promise.all(words.map((w) => this.readStreak(childId, w)));
    return Object.fromEntries(words.flatMap((w, i) => (typeof streaks[i] === "number" ? [[w, streaks[i]]] : [])));
  }

  writeMockTest(childId: string, listId: string, result: MockTestResult) {
    return this.kv.put(this.mockTestKey(childId, listId), JSON.stringify(result));
  }

  deleteMockTest(childId: string, listId: string) {
    return this.kv.delete(this.mockTestKey(childId, listId));
  }

  async readMockTests(childId: string, lists: WordList[]): Promise<Record<string, MockTestResult>> {
    const results = await Promise.all(lists.map((l) => readRecord<MockTestResult>(this.kv, this.mockTestKey(childId, l.id))));
    return Object.fromEntries(lists.flatMap((l, i) => (results[i] ? [[l.id, results[i]]] : [])));
  }
}
