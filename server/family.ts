/** Family sync request handling for the Pages Functions in /functions (ADR 0001): who may call, and what each call does. */
import { vocabularyWords as builtInWords } from "../src/data/learningData";
import { canonicalCode, normalizeCode } from "../src/family/codes";
import { MAX_CHILDREN, MIN_ACTIVE_WORDS, TRICKY_CLEARED, mergedStreak, wordKey } from "../src/family/rules";
import { FamilyRecord, FamilyRepository, LEGACY_DEVICE, readFamilyRecord, writeFamilyRecord } from "./repository";
import { DEFAULT_CHILD_EMOJI } from "./types";
import type { Child, ChildState, Env, FamilyState, MockTestResult, Role, WordList } from "./types";
import { HttpError, MAX_ACTIVITY_BODY_BYTES, MAX_ACTIVITY_DAYS, MAX_CORRECT_TOTAL_DEVICES, MAX_LISTS, MAX_LIST_WORDS, MAX_MOCK_TEST_HISTORY, MAX_PROGRESS_WORDS, MAX_WORD_BANK_ENTRIES, readBody, readChildEmoji, readDailyActivity, readGrade, requireRoom, readInt, readListId, readNickname, readWordBankWrite, readWordKey, readWordListBody } from "./validation";

export type * from "./types";

const FAMILY_ID_LENGTH = 8;
const SECRET_LENGTH = 20; // 20 Crockford base32 characters = 100 random bits
// Crockford base32: no i, l, o, u, so typed codes are hard to misread.
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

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

/** The first group pair of a shown code is the Family id. */
const formatCode = (familyId: string, secret: string) => canonicalCode(familyId + secret);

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

/** The tail of each Family's queue of index writes in this process. */
const indexWrites = new Map<string, Promise<unknown>>();

/**
 * Runs `write` once the Family's earlier index writes in this process are done, so two read-modify-writes of the
 * list index or the Family record (its Children and codes) can't interleave and drop an entry.
 * shortcut: one process only (the whole self-host, one Cloudflare isolate); two isolates writing in the same instant can still drop one update. Move the indexes to a Durable Object if that ever bites.
 */
function oneIndexWriteAtATime<T>(familyId: string, write: () => Promise<T>): Promise<T> {
  const run = (indexWrites.get(familyId) ?? Promise.resolve()).then(write);
  const done = run.catch(() => undefined);
  indexWrites.set(familyId, done);
  void done.then(() => { if (indexWrites.get(familyId) === done) indexWrites.delete(familyId); });
  return run;
}

/** The Family record as it is now: inside an index write, fresher than the one read to authenticate. */
const currentFamily = async (env: Env, caller: Caller): Promise<Caller> => ({ ...caller, family: (await readFamilyRecord(env.FAMILY_KV, caller.family.id)) ?? caller.family });

const tooFewForActive = () => new HttpError(409, `The Active List needs at least ${MIN_ACTIVE_WORDS} Words`);

interface Caller {
  family: FamilyRecord;
  role: Role;
  repo: FamilyRepository;
}

/** Identifies the caller from `Authorization: Bearer <code>`; 401 for a missing or unknown code. */
async function authenticate(request: Request, env: Env): Promise<Caller> {
  const kv = env.FAMILY_KV;
  const code = normalizeCode(request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "");
  if (code.length !== FAMILY_ID_LENGTH + SECRET_LENGTH) throw new HttpError(401, "Unknown code");
  const family = await readFamilyRecord(kv, code.slice(0, FAMILY_ID_LENGTH));
  if (!family) throw new HttpError(401, "Unknown code");
  const hash = await hashCode(code);
  const repo = new FamilyRepository(kv, family.id);
  if (constantTimeEqual(hash, family.parentCodeHash)) return { family, role: "parent", repo };
  if (constantTimeEqual(hash, family.childCodeHash)) return { family, role: "child", repo };
  throw new HttpError(401, "Unknown code");
}

/** The Parent caller, or 401/403. */
async function authenticateParent(request: Request, env: Env) {
  const caller = await authenticate(request, env);
  if (caller.role !== "parent") throw new HttpError(403, "Only a Parent Device can change this");
  return caller;
}

/**
 * The Child a Child-scoped call names by `childId`, or 404 if they aren't in the caller's Family.
 * No `childId` from the Play Code means the first Child: writes queued by an app from before several Children carry none.
 * A Parent Code call must name one (400).
 */
async function childOf({ repo, family, role }: Caller, childId: unknown): Promise<Child> {
  if (childId === undefined && role === "child") return repo.readChild(family.childIds[0]);
  if (childId === undefined) throw new HttpError(400, "childId is required");
  if (typeof childId !== "string" || !family.childIds.includes(childId)) throw new HttpError(404, "No such Child");
  return repo.readChild(childId);
}

/** The nickname, emoji and Grade an Add Child or Edit Child call sets; no Grade (an older app) leaves it as it was. */
function readChildFields(body: Record<string, unknown>) {
  const grade = readGrade(body);
  return { nickname: readNickname(body), emoji: readChildEmoji(body), ...(grade !== undefined && { grade }) };
}

const readChildren = ({ repo, family }: Caller) => Promise.all(family.childIds.map((id) => repo.readChild(id)));

/** The Family's Word List with `id`, or 404. */
async function readListOf({ repo }: Caller, rawId: unknown): Promise<WordList> {
  const id = readListId(rawId);
  const list = (await repo.readListIndex()).includes(id) ? await repo.readList(id) : null;
  if (!list) throw new HttpError(404, "No such Word List");
  return list;
}

const BUILT_IN_KEYS = new Set(builtInWords.map((w) => wordKey(w.english)));

/** Whether the Word Bank has a Word with this key: a built-in Word, a Parent-added one, or a built-in Word's new name. */
async function isInWordBank({ repo }: Caller, key: string) {
  if (BUILT_IN_KEYS.has(key)) return true;
  const index = await repo.readWordIndex();
  if (index.includes(`added:${key}`)) return true;
  const edits = await Promise.all(index.filter((id) => id.startsWith("edits:")).map((id) => repo.readWord(id)));
  return edits.some((w) => w !== null && wordKey(w.english) === key);
}

async function childState({ repo, role }: Caller, child: Child, lists: WordList[]): Promise<ChildState> {
  const [progress, mockTestHistory] = await Promise.all([repo.readProgress(child.id), repo.readMockTests(child.id, lists)]);
  const mockTests = Object.fromEntries(Object.entries(mockTestHistory).map(([id, results]) => [id, results[results.length - 1]]));
  const state: ChildState = { child, progress, mockTests, correctTotals: await repo.readCorrectTotals(child.id) };
  // Only a Parent's read carries history and Daily Activity, so the Play Device's sync stays as small as before.
  return role === "parent" ? { ...state, mockTestHistory, activity: await repo.readActivity(child.id) } : state;
}

async function familyState(caller: Caller): Promise<FamilyState> {
  const { repo } = caller;
  const [childRecords, lists, wordBank] = await Promise.all([readChildren(caller), repo.readLists(), repo.readWordBank()]);
  const children = await Promise.all(childRecords.map((child) => childState(caller, child, lists)));
  return { role: caller.role, children, lists, wordBank };
}

/** POST /api/family {nickname, emoji?, grade?} → 201 {parentCode, childCode, family}, the first Child named. The codes are only ever returned here. */
export async function createFamily(request: Request, env: Env) {
  const body = await readBody(request);
  const nickname = readNickname(body);
  // An app from before Children had emoji sends none.
  const emoji = body.emoji === undefined ? DEFAULT_CHILD_EMOJI : readChildEmoji(body);
  const grade = readGrade(body);
  const kv = env.FAMILY_KV;

  // No "is this id free?" read first: KV caches a miss for up to 60s, which would make the new codes look unknown to a device joining right away.
  // shortcut: a 40-bit id collision is ignored; check with a Durable Object if Families ever number in the millions.
  const id = randomString(FAMILY_ID_LENGTH);
  const parentSecret = randomString(SECRET_LENGTH);
  const childSecret = randomString(SECRET_LENGTH);
  const child: Child = { id: randomString(FAMILY_ID_LENGTH), nickname, emoji, ...(grade !== undefined && { grade }), activeListId: null, listLocked: false };
  const family: FamilyRecord = {
    id,
    parentCodeHash: await hashCode(id + parentSecret),
    childCodeHash: await hashCode(id + childSecret),
    codeVersion: 1,
    childIds: [child.id],
  };
  const repo = new FamilyRepository(kv, id);
  await repo.writeChild(child);
  await repo.writeListIndex([]);
  await writeFamilyRecord(kv, family);

  return json(201, {
    parentCode: formatCode(id, parentSecret),
    childCode: formatCode(id, childSecret),
    family: {
      role: "parent",
      children: [{ child, progress: {}, mockTests: {}, correctTotals: {}, mockTestHistory: {}, activity: {} }],
      lists: [],
      wordBank: { added: {}, edits: {} },
    } satisfies FamilyState,
  });
}

/** POST /api/family/codes: Parent Code only → 200 {parentCode, childCode, family}. New codes replace both old ones, so every device joined with them is rejected. */
export async function resetCodes(request: Request, env: Env) {
  const caller = await authenticateParent(request, env);
  const { id } = caller.family;
  const parentSecret = randomString(SECRET_LENGTH);
  const childSecret = randomString(SECRET_LENGTH);
  // In the queue with the Children's writes, so neither writes back the other's stale copy of the Family record.
  return oneIndexWriteAtATime(id, async () => {
    const current = await currentFamily(env, caller);
    const family: FamilyRecord = {
      ...current.family,
      parentCodeHash: await hashCode(id + parentSecret),
      childCodeHash: await hashCode(id + childSecret),
      codeVersion: current.family.codeVersion + 1,
    };
    await writeFamilyRecord(env.FAMILY_KV, family);
    return json(200, {
      parentCode: formatCode(id, parentSecret),
      childCode: formatCode(id, childSecret),
      family: await familyState({ ...current, family }),
    });
  });
}

/** GET /api/family with either code → the Family state as that role sees it. */
export async function readFamily(request: Request, env: Env) {
  return json(200, await familyState(await authenticate(request, env)));
}

/** POST /api/family/children {nickname, emoji, grade?}: Parent Code only → 201 Family state. The new Child is last, on All Words, unlocked. */
export async function addChild(request: Request, env: Env) {
  const caller = await authenticateParent(request, env);
  const body = await readBody(request);
  const child: Child = { id: randomString(FAMILY_ID_LENGTH), ...readChildFields(body), activeListId: null, listLocked: false };
  return oneIndexWriteAtATime(caller.family.id, async () => {
    const current = await currentFamily(env, caller);
    requireRoom(current.family.childIds.length, MAX_CHILDREN, "Children");
    await caller.repo.writeChild(child);
    const family = { ...current.family, childIds: [...current.family.childIds, child.id] };
    await writeFamilyRecord(env.FAMILY_KV, family);
    return json(201, await familyState({ ...current, family }));
  });
}

/** PUT /api/family/children/:id {nickname, emoji, grade?}: Parent Code only. Renames the Child and sets their emoji and Grade. */
export async function updateChild(request: Request, env: Env, childId: unknown) {
  const caller = await authenticateParent(request, env);
  const fields = readChildFields(await readBody(request));
  await caller.repo.writeChild({ ...(await childOf(caller, childId)), ...fields });
  return json(200, await familyState(caller));
}

/** DELETE /api/family/children/:id: Parent Code only. Deletes the Child with their progress, Mock Test history and Daily Activity; the last Child stays (409). */
export async function removeChild(request: Request, env: Env, childId: unknown) {
  const caller = await authenticateParent(request, env);
  return oneIndexWriteAtATime(caller.family.id, async () => {
    const current = await currentFamily(env, caller);
    const { id } = await childOf(current, childId);
    if (current.family.childIds.length === 1) throw new HttpError(409, "A Family needs at least one Child");
    // Leave the Family first, so a failure part way leaves unreachable data rather than a Child missing half their record.
    const family = { ...current.family, childIds: current.family.childIds.filter((c) => c !== id) };
    await writeFamilyRecord(env.FAMILY_KV, family);
    await current.repo.deleteChild(id, await current.repo.readListIndex());
    return json(200, await familyState({ ...current, family }));
  });
}

/** POST /api/family/lists {name, testDate, words}: Parent Code only → 201 {list, family}. */
export async function createWordList(request: Request, env: Env) {
  const caller = await authenticateParent(request, env);
  const { repo } = caller;
  const list: WordList = { id: randomString(FAMILY_ID_LENGTH), ...readWordListBody(await readBody(request)), updatedAt: new Date().toISOString() };
  await oneIndexWriteAtATime(caller.family.id, async () => {
    const index = await repo.readListIndex();
    requireRoom(index.length, MAX_LISTS, "Word Lists");
    await repo.writeList(list);
    await repo.writeListIndex([...index, list.id]);
  });
  return json(201, { list, family: await familyState(caller) });
}

/** PUT /api/family/lists/:id {name, testDate, words}: Parent Code only. Each list is its own item, so two saves resolve as last-save-wins for that list. */
export async function saveWordList(request: Request, env: Env, rawId: unknown) {
  const caller = await authenticateParent(request, env);
  const fields = readWordListBody(await readBody(request));
  const { id } = await readListOf(caller, rawId);
  const children = await readChildren(caller);
  if (children.some((c) => c.activeListId === id) && fields.words.length < MIN_ACTIVE_WORDS) throw tooFewForActive();
  await caller.repo.writeList({ id, ...fields, updatedAt: new Date().toISOString() });
  return json(200, await familyState(caller));
}

/** DELETE /api/family/lists/:id: Parent Code only. Every Child whose Active List it was falls back to All Words. */
export async function deleteWordList(request: Request, env: Env, rawId: unknown) {
  const caller = await authenticateParent(request, env);
  const { repo } = caller;
  const { id } = await readListOf(caller, rawId);
  await oneIndexWriteAtATime(caller.family.id, async () => repo.writeListIndex((await repo.readListIndex()).filter((l) => l !== id)));
  await repo.deleteList(id);
  for (const child of await readChildren(caller)) {
    if (child.activeListId === id) await repo.writeChild({ ...child, activeListId: null });
    await repo.deleteMockTest(child.id, id);
  }
  return json(200, await familyState(caller));
}

/** PUT /api/family/active {childId, listId, locked?}: Parent Code only; null means All Words. Without `locked`, the lock stays as it was. */
export async function setActiveList(request: Request, env: Env) {
  const caller = await authenticateParent(request, env);
  const { childId, listId, locked } = await readBody(request);
  if (listId === undefined) throw new HttpError(400, "listId must be a list id or null");
  if (locked !== undefined && typeof locked !== "boolean") throw new HttpError(400, "locked must be true or false");
  const child = await childOf(caller, childId);
  let activeListId: string | null = null;
  if (listId !== null) {
    const list = await readListOf(caller, listId);
    if (list.words.length < MIN_ACTIVE_WORDS) throw tooFewForActive();
    activeListId = list.id;
  }
  await caller.repo.writeChild({ ...child, activeListId, listLocked: locked ?? child.listLocked });
  return json(200, await familyState(caller));
}

/**
 * Whether the built-in Word keyed `key` was renamed, freeing its English for an added Word.
 * shortcut: misses an added Word clashing with another built-in Word renamed onto its English; only a hand-made request does that, since the client refuses it.
 */
async function renamedAway(repo: FamilyRepository, index: string[], key: string) {
  if (!index.includes(`edits:${key}`)) return false;
  const edit = await repo.readWord(`edits:${key}`);
  return !!edit && wordKey(edit.english) !== key;
}

/** PUT /api/family/words {kind, key, word}: Parent Code only; a null word deletes it. Each Word is its own item, so saves are last-save-wins per Word. */
export async function writeWordBank(request: Request, env: Env) {
  const caller = await authenticateParent(request, env);
  const { repo } = caller;
  const { kind, key, word } = readWordBankWrite(await readBody(request));
  const id = `${kind}:${key}`;
  const index = await repo.readWordIndex();
  // The client keeps an edit only for a built-in Word, and an added Word only when no built-in Word goes by its English.
  if (word && kind === "edits" && !BUILT_IN_KEYS.has(key)) throw new HttpError(400, "only a built-in Word can be edited");
  if (word && kind === "added" && BUILT_IN_KEYS.has(key) && !(await renamedAway(repo, index, key))) throw new HttpError(409, "a built-in Word already has this English");
  // shortcut: two Parents adding Words in the same instant can drop one index update; move this into oneIndexWriteAtATime too if that bites.
  if (word) {
    if (!index.includes(id)) requireRoom(index.length, MAX_WORD_BANK_ENTRIES, "Word Bank entries");
    await repo.writeWord(id, word);
    if (!index.includes(id)) await repo.writeWordIndex([...index, id]);
  } else {
    await repo.writeWordIndex(index.filter((i) => i !== id));
    await repo.deleteWord(id);
  }
  return json(200, await familyState(caller));
}

/**
 * PUT /api/family/progress/move {from, to}: Parent Code only. Moves every Child's progress, when a Parent renames a Word. A rename keeps the Word's identity, so the Child's progress follows it;
 * merging onto a Word with its own progress keeps the lower count, so a Word Tricky under either name stays Tricky.
 */
export async function moveProgress(request: Request, env: Env) {
  const caller = await authenticateParent(request, env);
  const body = await readBody(request);
  const from = readWordKey(body.from, "from");
  const to = readWordKey(body.to, "to");
  if (from !== to) {
    const { repo, family } = caller;
    for (const childId of family.childIds) {
      const [moved, kept] = await Promise.all([repo.readStreak(childId, from), repo.readStreak(childId, to)]);
      if (typeof moved === "number") {
        await repo.writeStreak(childId, to, mergedStreak(moved, kept ?? undefined));
        await repo.deleteStreak(childId, from);
      }
    }
  }
  return json(200, await familyState(caller));
}

/** PUT /api/family/progress {childId?, word, correctStreak}: either code (ADR 0001: a Parent Device records for a Child playing on it). */
export async function saveProgress(request: Request, env: Env) {
  const caller = await authenticate(request, env);
  const body = await readBody(request);
  const word = readWordKey(body.word, "word");
  const correctStreak = readInt(body.correctStreak, 0, TRICKY_CLEARED, "correctStreak");
  if (!(await isInWordBank(caller, word))) throw new HttpError(400, "word must be in the Word Bank");
  const { id: childId } = await childOf(caller, body.childId);
  const index = await caller.repo.readProgressIndex(childId);
  if (!index.includes(word)) requireRoom(index.length, MAX_PROGRESS_WORDS, "Words with progress");
  await caller.repo.writeStreak(childId, word, correctStreak);
  return new Response(null, { status: 204 });
}

/** PUT /api/family/mock-test {childId?, listId, score, total, wrong}: either code (ADR 0001: a Parent Device records for a Child playing on it). Becomes the list's latest Mock Test Result and joins its history. */
export async function saveMockTestResult(request: Request, env: Env) {
  const caller = await authenticate(request, env);
  const body = await readBody(request);
  const total = readInt(body.total, 1, MAX_LIST_WORDS, "total");
  const score = readInt(body.score, 0, total, "score");
  if (!Array.isArray(body.wrong) || body.wrong.length !== total - score) {
    throw new HttpError(400, "wrong must list one Word per wrong answer");
  }
  const wrong = body.wrong.map((w) => readWordKey(w, "each wrong Word"));
  const list = await readListOf(caller, body.listId);
  if (total !== list.words.length) throw new HttpError(400, "total must be the Word List's Word count");
  if (!wrong.every((w) => list.words.includes(w))) throw new HttpError(400, "each wrong Word must be in the Word List");
  const result: MockTestResult = { score, total, date: new Date().toISOString(), wrong };
  const { id: childId } = await childOf(caller, body.childId);
  await caller.repo.writeMockTest(childId, list.id, result, MAX_MOCK_TEST_HISTORY);
  return new Response(null, { status: 204 });
}

/**
 * PUT /api/family/activity {deviceId?, childId?, date, levels, rounds, mistakes, correctTotal?}: either code (ADR 0001: a Parent Device records for a Child playing on it).
 * Sets the device's whole tally for that local day, so a resend can't double-count; the Parent reads the devices' sum.
 * `correctTotal`, the device's running total of the Child's correct answers, is kept apart and never pruned: it earns Stickers.
 */
export async function saveActivity(request: Request, env: Env) {
  const caller = await authenticate(request, env);
  const body = await readBody(request, MAX_ACTIVITY_BODY_BYTES);
  const { deviceId = LEGACY_DEVICE, date, activity, correctTotal } = readDailyActivity(body);
  const { id: childId } = await childOf(caller, body.childId);
  await caller.repo.writeActivity(childId, date, deviceId, activity, MAX_ACTIVITY_DAYS);
  if (correctTotal !== undefined) await caller.repo.writeCorrectTotal(childId, deviceId, correctTotal, MAX_CORRECT_TOTAL_DEVICES);
  return new Response(null, { status: 204 });
}
