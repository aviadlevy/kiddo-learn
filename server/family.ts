/** Family sync backend logic shared by the Pages Functions in /functions (ADR 0001). */

/** The subset of Workers KV the backend uses. */
export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface Env {
  FAMILY_KV: KV;
}

/** What Cloudflare passes a Pages Function. */
export type Context = { request: Request; env: Env; params: Record<string, string | string[] | undefined> };

export type Role = "parent" | "child";

export interface Child {
  id: string;
  nickname: string;
  /** The Active List's id, or null for All Words. */
  activeListId: string | null;
}

/** A named selection of Words, referred to by their lowercased English. */
export interface WordList {
  id: string;
  name: string;
  /** YYYY-MM-DD, or null. */
  testDate: string | null;
  words: string[];
  updatedAt: string;
}

/** A Word as the Parent saved it. */
export interface Word {
  english: string;
  hebrew: string;
  /** Empty when the Word has no emoji; its Hebrew is then the Clue. */
  emoji: string;
  category: string;
  difficulty?: "easy" | "medium" | "hard" | "expert";
}

/** Which part of the Word Bank delta a Word belongs to: a Parent-added Word, or a Parent edit to a built-in Word. */
export type WordKind = "added" | "edits";

/**
 * The Parent's changes on top of the built-in Words, keyed by lowercased English:
 * a Parent-added Word by its own English, an edit by the built-in Word's original English.
 */
export interface FamilyWordBank {
  added: Record<string, Word>;
  edits: Record<string, Word>;
}

/** For each Word with a Mistake, keyed by lowercased English: correct answers in a row since its last Mistake. */
export type Progress = Record<string, number>;

/** The latest Mock Test on a Word List. */
export interface MockTestResult {
  score: number;
  total: number;
  /** When the server saved it, as an ISO time. */
  date: string;
  /** Lowercased English of the Words answered wrong. */
  wrong: string[];
}

/** What a device sees when it reads its Family. */
export interface FamilyState {
  role: Role;
  child: Child;
  lists: WordList[];
  wordBank: FamilyWordBank;
  /** The Child's progress on the Words in the Family's Word Lists. */
  progress: Progress;
  /** The latest Mock Test Result of each Word List that has one, keyed by list id. */
  mockTests: Record<string, MockTestResult>;
}

interface FamilyRecord {
  id: string;
  parentCodeHash: string;
  childCodeHash: string;
  codeVersion: number;
  childIds: string[];
}

const MAX_BODY_BYTES = 4096;
const MAX_NICKNAME = 30;
const MAX_LIST_NAME = 40;
const MAX_WORD = 60;
const MAX_LIST_WORDS = 100;
const MAX_HEBREW = 60;
const MAX_EMOJI = 16;
const MAX_CATEGORY = 30;
const WORD_KINDS: readonly string[] = ["added", "edits"] satisfies WordKind[];
const DIFFICULTIES: readonly string[] = ["easy", "medium", "hard", "expert"];
/** Fewest Words a Word List needs to be the Active List. */
const MIN_ACTIVE_WORDS = 2;
/** Correct answers in a row that stop a Word being Tricky; counting further changes nothing. */
const TRICKY_CLEARED = 2;
const FAMILY_ID_LENGTH = 8;
const SECRET_LENGTH = 20; // 20 Crockford base32 characters = 100 random bits
// Crockford base32: no i, l, o, u, so typed codes are hard to misread.
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/** Runs a handler, turning HttpError into its status and anything else into a generic 500. */
export async function handle(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof HttpError) return json(err.status, { error: err.message });
    return json(500, { error: "Server error" });
  }
}

function randomString(length: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b & 31]).join("");
}

/** A code as typed: drop spaces and dashes, lowercase, and read the look-alike letters as their digits. */
const normalizeCode = (code: string) =>
  code.toLowerCase().replace(/[^0-9a-z]/g, "").replace(/o/g, "0").replace(/[il]/g, "1");

/** Shown as groups of 4, e.g. "ab12-cd34-...". The first group pair is the Family id. */
const formatCode = (familyId: string, secret: string) => (familyId + secret).match(/.{1,4}/g)!.join("-");

// Codes carry 100 random bits, so a fast hash is enough; a slow password hash only matters for guessable secrets.
async function hashCode(normalized: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compares two equal-length hex hashes without stopping at the first difference. */
function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function readRecord<T>(kv: KV, key: string): Promise<T | null> {
  const raw = await kv.get(key);
  return raw === null ? null : (JSON.parse(raw) as T);
}

const familyKey = (id: string) => `family:${id}`;
const childKey = (familyId: string, childId: string) => `family:${familyId}:child:${childId}`;
/** The ids of the Family's Word Lists, in creation order. */
const listIndexKey = (familyId: string) => `family:${familyId}:lists`;
const listKey = (familyId: string, listId: string) => `family:${familyId}:list:${listId}`;
/** The `kind:key` ids of the Family's Word Bank entries. */
const wordIndexKey = (familyId: string) => `family:${familyId}:words`;
const wordItemKey = (familyId: string, id: string) => `family:${familyId}:word:${id}`;
// One item per Word, so each answer is its own last-save-wins write.
const progressKey = (familyId: string, childId: string, word: string) => `family:${familyId}:child:${childId}:progress:${word}`;
// Latest only: each Mock Test replaces the list's previous result.
const mockTestKey = (familyId: string, childId: string, listId: string) => `family:${familyId}:child:${childId}:mocktest:${listId}`;

/** Reads and parses a JSON object body, refusing anything oversized or malformed. */
async function readBody(request: Request): Promise<Record<string, unknown>> {
  const declared = Number(request.headers.get("Content-Length") ?? 0);
  if (declared > MAX_BODY_BYTES) throw new HttpError(413, "Body too large");
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) throw new HttpError(413, "Body too large");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, "Body must be JSON");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new HttpError(400, "Body must be a JSON object");
  return body as Record<string, unknown>;
}

function readNickname(body: Record<string, unknown>) {
  const nickname = typeof body.nickname === "string" ? body.nickname.trim() : "";
  if (!nickname || nickname.length > MAX_NICKNAME) throw new HttpError(400, `nickname must be 1-${MAX_NICKNAME} characters`);
  return nickname;
}

function readWordListBody(body: Record<string, unknown>) {
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name || name.length > MAX_LIST_NAME) throw new HttpError(400, `name must be 1-${MAX_LIST_NAME} characters`);
  const testDate = body.testDate ?? null;
  if (testDate !== null && (typeof testDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(testDate))) {
    throw new HttpError(400, "testDate must be YYYY-MM-DD or null");
  }
  if (!Array.isArray(body.words) || body.words.length > MAX_LIST_WORDS) throw new HttpError(400, `words must be a list of up to ${MAX_LIST_WORDS}`);
  const words = body.words.map((w) => {
    const key = typeof w === "string" ? w.trim().toLowerCase() : "";
    if (!key || key.length > MAX_WORD) throw new HttpError(400, `each Word must be 1-${MAX_WORD} characters`);
    return key;
  });
  // Word identity is the lowercased English, so "Dog" and "dog" are one entry.
  return { name, testDate, words: [...new Set(words)] };
}

const trimmed = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function readWord(v: unknown): Word {
  const w = (typeof v === "object" && v !== null && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  const english = trimmed(w.english);
  const hebrew = trimmed(w.hebrew);
  const category = trimmed(w.category);
  if (!english || english.length > MAX_WORD) throw new HttpError(400, `english must be 1-${MAX_WORD} characters`);
  if (!hebrew || hebrew.length > MAX_HEBREW) throw new HttpError(400, `hebrew must be 1-${MAX_HEBREW} characters`);
  if (typeof w.emoji !== "string" || w.emoji.length > MAX_EMOJI) throw new HttpError(400, `emoji must be text of up to ${MAX_EMOJI} characters`);
  if (!category || category.length > MAX_CATEGORY) throw new HttpError(400, `category must be 1-${MAX_CATEGORY} characters`);
  if (w.difficulty !== undefined && !DIFFICULTIES.includes(w.difficulty as string)) throw new HttpError(400, "unknown difficulty");
  const word: Word = { english, hebrew, emoji: w.emoji.trim(), category };
  if (w.difficulty !== undefined) word.difficulty = w.difficulty as Word["difficulty"];
  return word;
}

/** Reads `{kind, key, word}`; a null `word` deletes the entry. A Parent-added Word is keyed by its own lowercased English. */
function readWordBankWrite(body: Record<string, unknown>) {
  if (typeof body.kind !== "string" || !WORD_KINDS.includes(body.kind)) throw new HttpError(400, `kind must be one of ${WORD_KINDS.join(", ")}`);
  const key = typeof body.key === "string" ? body.key : "";
  if (!key || key.length > MAX_WORD || key !== key.trim().toLowerCase()) throw new HttpError(400, `key must be lowercased English of 1-${MAX_WORD} characters`);
  const word = body.word === null ? null : readWord(body.word);
  if (word && body.kind === "added" && word.english.toLowerCase() !== key) throw new HttpError(400, "an added Word is keyed by its English");
  return { id: `${body.kind}:${key}`, word };
}

/** A list id from the URL; anything that isn't one of ours can't name a list. */
function readListId(raw: unknown) {
  if (typeof raw !== "string" || !/^[0-9a-z]{8}$/.test(raw)) throw new HttpError(404, "No such Word List");
  return raw;
}

/** The Family's Word List with `id`, or 404. */
async function readListOf(kv: KV, familyId: string, rawId: unknown): Promise<WordList> {
  const id = readListId(rawId);
  const list = (await readListIndex(kv, familyId)).includes(id) ? await readRecord<WordList>(kv, listKey(familyId, id)) : null;
  if (!list) throw new HttpError(404, "No such Word List");
  return list;
}

const tooFewForActive = () => new HttpError(409, `The Active List needs at least ${MIN_ACTIVE_WORDS} Words`);

interface Caller {
  family: FamilyRecord;
  role: Role;
}

/** Identifies the caller from `Authorization: Bearer <code>`; 401 for a missing or unknown code. */
async function authenticate(request: Request, kv: KV): Promise<Caller> {
  const code = normalizeCode(request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "");
  if (code.length !== FAMILY_ID_LENGTH + SECRET_LENGTH) throw new HttpError(401, "Unknown code");
  const family = await readRecord<FamilyRecord>(kv, familyKey(code.slice(0, FAMILY_ID_LENGTH)));
  if (!family) throw new HttpError(401, "Unknown code");
  const hash = await hashCode(code);
  if (constantTimeEqual(hash, family.parentCodeHash)) return { family, role: "parent" };
  if (constantTimeEqual(hash, family.childCodeHash)) return { family, role: "child" };
  throw new HttpError(401, "Unknown code");
}

function requireParent(caller: Caller) {
  if (caller.role !== "parent") throw new HttpError(403, "Only a Parent Device can change this");
}

// Exactly one Child for now; the record keeps a list so a second Child needs no migration.
async function readChild(kv: KV, family: FamilyRecord): Promise<Child> {
  const child = await readRecord<Partial<Child>>(kv, childKey(family.id, family.childIds[0]));
  if (!child?.id || !child.nickname) throw new Error("Family has no Child record");
  return { id: child.id, nickname: child.nickname, activeListId: child.activeListId ?? null };
}

const writeChild = (kv: KV, familyId: string, child: Child) => kv.put(childKey(familyId, child.id), JSON.stringify(child));

// Families created before Word Lists have no index yet: that means no lists.
const readListIndex = async (kv: KV, familyId: string) => (await readRecord<string[]>(kv, listIndexKey(familyId))) ?? [];

async function readLists(kv: KV, familyId: string): Promise<WordList[]> {
  const ids = await readListIndex(kv, familyId);
  const lists = await Promise.all(ids.map((id) => readRecord<WordList>(kv, listKey(familyId, id))));
  return lists
    .filter((l): l is WordList => l !== null)
    .map((l) => ({ id: l.id, name: l.name, testDate: l.testDate, words: l.words, updatedAt: l.updatedAt }));
}

// Families created before Word Bank sync have no index yet: that means no Parent changes.
const readWordIndex = async (kv: KV, familyId: string) => (await readRecord<string[]>(kv, wordIndexKey(familyId))) ?? [];

async function readWordBank(kv: KV, familyId: string): Promise<FamilyWordBank> {
  const ids = await readWordIndex(kv, familyId);
  const words = await Promise.all(ids.map((id) => readRecord<Word>(kv, wordItemKey(familyId, id))));
  const wordBank: FamilyWordBank = { added: {}, edits: {} };
  ids.forEach((id, i) => {
    const word = words[i];
    const split = id.indexOf(":");
    if (word) wordBank[id.slice(0, split) as WordKind][id.slice(split + 1)] = word;
  });
  return wordBank;
}

// KV can't list keys cheaply, so progress is read for the Words in Word Lists: the only ones a Parent or Tricky Practice sees.
async function readProgress(kv: KV, familyId: string, childId: string, lists: WordList[]): Promise<Progress> {
  const words = [...new Set(lists.flatMap((l) => l.words))];
  const streaks = await Promise.all(words.map((w) => readRecord<number>(kv, progressKey(familyId, childId, w))));
  return Object.fromEntries(words.flatMap((w, i) => (typeof streaks[i] === "number" ? [[w, streaks[i]]] : [])));
}

async function readMockTests(kv: KV, familyId: string, childId: string, lists: WordList[]): Promise<Record<string, MockTestResult>> {
  const results = await Promise.all(lists.map((l) => readRecord<MockTestResult>(kv, mockTestKey(familyId, childId, l.id))));
  return Object.fromEntries(lists.flatMap((l, i) => (results[i] ? [[l.id, results[i]]] : [])));
}

async function familyState(kv: KV, caller: Caller): Promise<FamilyState> {
  const [child, lists, wordBank] = await Promise.all([
    readChild(kv, caller.family), readLists(kv, caller.family.id), readWordBank(kv, caller.family.id),
  ]);
  const [progress, mockTests] = await Promise.all([
    readProgress(kv, caller.family.id, child.id, lists),
    readMockTests(kv, caller.family.id, child.id, lists),
  ]);
  return { role: caller.role, child, lists, wordBank, progress, mockTests };
}

/** The Parent caller, or 401/403. */
async function authenticateParent(request: Request, kv: KV) {
  const caller = await authenticate(request, kv);
  // OX Agent: Authentication-Jwt-Security prevented: Word List and Active List writes need the Parent Code
  requireParent(caller);
  return caller;
}

/** POST /api/family {nickname} → 201 {parentCode, childCode, family}. The codes are only ever returned here. */
export async function createFamily(request: Request, env: Env) {
  const nickname = readNickname(await readBody(request));
  const kv = env.FAMILY_KV;

  // No "is this id free?" read first: KV caches a miss for up to 60s, which would make the new codes look unknown to a device joining right away.
  // shortcut: a 40-bit id collision is ignored; check with a Durable Object if Families ever number in the millions.
  const id = randomString(FAMILY_ID_LENGTH);
  const parentSecret = randomString(SECRET_LENGTH);
  const childSecret = randomString(SECRET_LENGTH);
  const childRecord: Child = { id: randomString(FAMILY_ID_LENGTH), nickname, activeListId: null };
  const family: FamilyRecord = {
    id,
    parentCodeHash: await hashCode(id + parentSecret),
    childCodeHash: await hashCode(id + childSecret),
    codeVersion: 1,
    childIds: [childRecord.id],
  };
  await kv.put(childKey(id, childRecord.id), JSON.stringify(childRecord));
  await kv.put(listIndexKey(id), "[]");
  await kv.put(familyKey(id), JSON.stringify(family));

  return json(201, {
    parentCode: formatCode(id, parentSecret),
    childCode: formatCode(id, childSecret),
    family: { role: "parent", child: childRecord, lists: [], wordBank: { added: {}, edits: {} }, progress: {}, mockTests: {} } satisfies FamilyState,
  });
}

/** POST /api/family/codes: Parent Code only → 200 {parentCode, childCode, family}. New codes replace both old ones, so every device joined with them is rejected. */
export async function resetCodes(request: Request, env: Env) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateParent(request, kv);
  const { id } = caller.family;
  const parentSecret = randomString(SECRET_LENGTH);
  const childSecret = randomString(SECRET_LENGTH);
  const family: FamilyRecord = {
    ...caller.family,
    parentCodeHash: await hashCode(id + parentSecret),
    childCodeHash: await hashCode(id + childSecret),
    codeVersion: caller.family.codeVersion + 1,
  };
  await kv.put(familyKey(id), JSON.stringify(family));
  return json(200, {
    parentCode: formatCode(id, parentSecret),
    childCode: formatCode(id, childSecret),
    family: await familyState(kv, { family, role: "parent" }),
  });
}

/** GET /api/family with either code → the Family state as that role sees it. */
export async function readFamily(request: Request, env: Env) {
  const caller = await authenticate(request, env.FAMILY_KV);
  return json(200, await familyState(env.FAMILY_KV, caller));
}

/** PUT /api/family/child {nickname}: Parent Code only. */
export async function renameChild(request: Request, env: Env) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateParent(request, kv);
  const nickname = readNickname(await readBody(request));
  await writeChild(kv, caller.family.id, { ...(await readChild(kv, caller.family)), nickname });
  return json(200, await familyState(kv, caller));
}

/** POST /api/family/lists {name, testDate, words}: Parent Code only → 201 {list, family}. */
export async function createWordList(request: Request, env: Env) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateParent(request, kv);
  const list: WordList = { id: randomString(FAMILY_ID_LENGTH), ...readWordListBody(await readBody(request)), updatedAt: new Date().toISOString() };
  await kv.put(listKey(caller.family.id, list.id), JSON.stringify(list));
  // shortcut: two Parents creating or deleting lists in the same instant can drop one index update; move the index to a Durable Object if that ever bites.
  await kv.put(listIndexKey(caller.family.id), JSON.stringify([...(await readListIndex(kv, caller.family.id)), list.id]));
  return json(201, { list, family: await familyState(kv, caller) });
}

/** PUT /api/family/lists/:id {name, testDate, words}: Parent Code only. Each list is its own item, so two saves resolve as last-save-wins for that list. */
export async function saveWordList(request: Request, env: Env, rawId: unknown) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateParent(request, kv);
  const fields = readWordListBody(await readBody(request));
  const { id } = await readListOf(kv, caller.family.id, rawId);
  const child = await readChild(kv, caller.family);
  if (child.activeListId === id && fields.words.length < MIN_ACTIVE_WORDS) throw tooFewForActive();
  await kv.put(listKey(caller.family.id, id), JSON.stringify({ id, ...fields, updatedAt: new Date().toISOString() } satisfies WordList));
  return json(200, await familyState(kv, caller));
}

/** DELETE /api/family/lists/:id: Parent Code only. Deleting the Active List falls back to All Words. */
export async function deleteWordList(request: Request, env: Env, rawId: unknown) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateParent(request, kv);
  const { id } = await readListOf(kv, caller.family.id, rawId);
  const index = await readListIndex(kv, caller.family.id);
  await kv.put(listIndexKey(caller.family.id), JSON.stringify(index.filter((l) => l !== id)));
  const child = await readChild(kv, caller.family);
  if (child.activeListId === id) await writeChild(kv, caller.family.id, { ...child, activeListId: null });
  await kv.delete(listKey(caller.family.id, id));
  await kv.delete(mockTestKey(caller.family.id, child.id, id));
  return json(200, await familyState(kv, caller));
}

/** PUT /api/family/active {listId}: Parent Code only; null means All Words. */
export async function setActiveList(request: Request, env: Env) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateParent(request, kv);
  const { listId } = await readBody(request);
  if (listId === undefined) throw new HttpError(400, "listId must be a list id or null");
  let activeListId: string | null = null;
  if (listId !== null) {
    const list = await readListOf(kv, caller.family.id, listId);
    if (list.words.length < MIN_ACTIVE_WORDS) throw tooFewForActive();
    activeListId = list.id;
  }
  await writeChild(kv, caller.family.id, { ...(await readChild(kv, caller.family)), activeListId });
  return json(200, await familyState(kv, caller));
}

/** PUT /api/family/words {kind, key, word}: Parent Code only; a null word deletes it. Each Word is its own item, so saves are last-save-wins per Word. */
export async function writeWordBank(request: Request, env: Env) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateParent(request, kv);
  const { id, word } = readWordBankWrite(await readBody(request));
  const index = await readWordIndex(kv, caller.family.id);
  // shortcut: like the list index, two Parents adding Words in the same instant can drop one index update.
  if (word) {
    await kv.put(wordItemKey(caller.family.id, id), JSON.stringify(word));
    if (!index.includes(id)) await kv.put(wordIndexKey(caller.family.id), JSON.stringify([...index, id]));
  } else {
    await kv.put(wordIndexKey(caller.family.id), JSON.stringify(index.filter((i) => i !== id)));
    await kv.delete(wordItemKey(caller.family.id, id));
  }
  return json(200, await familyState(kv, caller));
}

/**
 * PUT /api/family/words/rename {from, to}: Parent Code only. A rename keeps the Word's identity, so the Child's progress follows it;
 * merging onto a Word with its own progress keeps the lower count, so a Word Tricky under either name stays Tricky.
 */
export async function renameWordProgress(request: Request, env: Env) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateParent(request, kv);
  const body = await readBody(request);
  const [from, to] = [body.from, body.to].map((v) => {
    const key = trimmed(v).toLowerCase();
    if (!key || key.length > MAX_WORD) throw new HttpError(400, `from and to must be 1-${MAX_WORD} characters`);
    return key;
  });
  const childId = caller.family.childIds[0];
  if (from !== to) {
    const [moved, kept] = await Promise.all([from, to].map((w) => readRecord<number>(kv, progressKey(caller.family.id, childId, w))));
    if (typeof moved === "number") {
      await kv.put(progressKey(caller.family.id, childId, to), JSON.stringify(typeof kept === "number" ? Math.min(moved, kept) : moved));
      await kv.delete(progressKey(caller.family.id, childId, from));
    }
  }
  return json(200, await familyState(kv, caller));
}

/** The Child caller, or 401/403 (ADR 0001: the Child Device is the one progress writer). */
async function authenticateChild(request: Request, kv: KV) {
  const caller = await authenticate(request, kv);
  // OX Agent: Authentication-Jwt-Security prevented: progress writes need the Child Code
  if (caller.role !== "child") throw new HttpError(403, "Only the Child Device records progress");
  return caller;
}

/** A Word's lowercased English from a request body, or 400. */
function readWordKey(raw: unknown, field: string) {
  const word = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!word || word.length > MAX_WORD) throw new HttpError(400, `${field} must be 1-${MAX_WORD} characters`);
  return word;
}

/** PUT /api/family/progress {word, correctStreak}: Child Code only. */
export async function saveProgress(request: Request, env: Env) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateChild(request, kv);
  const body = await readBody(request);
  const word = readWordKey(body.word, "word");
  const { correctStreak } = body;
  if (!Number.isInteger(correctStreak) || (correctStreak as number) < 0 || (correctStreak as number) > TRICKY_CLEARED) {
    throw new HttpError(400, `correctStreak must be a whole number 0-${TRICKY_CLEARED}`);
  }
  await kv.put(progressKey(caller.family.id, caller.family.childIds[0], word), JSON.stringify(correctStreak));
  return new Response(null, { status: 204 });
}

/** PUT /api/family/mock-test {listId, score, total, wrong}: Child Code only. Replaces the list's previous Mock Test Result. */
export async function saveMockTestResult(request: Request, env: Env) {
  const kv = env.FAMILY_KV;
  const caller = await authenticateChild(request, kv);
  const body = await readBody(request);
  const { score, total } = body;
  if (!Number.isInteger(total) || (total as number) < 1 || (total as number) > MAX_LIST_WORDS) {
    throw new HttpError(400, `total must be a whole number 1-${MAX_LIST_WORDS}`);
  }
  if (!Number.isInteger(score) || (score as number) < 0 || (score as number) > (total as number)) {
    throw new HttpError(400, "score must be a whole number 0-total");
  }
  if (!Array.isArray(body.wrong) || body.wrong.length !== (total as number) - (score as number)) {
    throw new HttpError(400, "wrong must list one Word per wrong answer");
  }
  const wrong = body.wrong.map((w) => readWordKey(w, "each wrong Word"));
  const list = await readListOf(kv, caller.family.id, body.listId);
  const result: MockTestResult = { score: score as number, total: total as number, date: new Date().toISOString(), wrong };
  await kv.put(mockTestKey(caller.family.id, caller.family.childIds[0], list.id), JSON.stringify(result));
  return new Response(null, { status: 204 });
}
