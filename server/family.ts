/** Family sync backend logic shared by the Pages Functions in /functions (ADR 0001). */

/** The subset of Workers KV the backend uses. */
export interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface Env {
  FAMILY_KV: KV;
}

/** What Cloudflare passes a Pages Function. */
export type Context = { request: Request; env: Env };

export type Role = "parent" | "child";

export interface Child {
  id: string;
  nickname: string;
}

/** What a device sees when it reads its Family. */
export interface FamilyState {
  role: Role;
  child: Child;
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

async function familyState(kv: KV, caller: Caller): Promise<FamilyState> {
  // Exactly one Child for now; the record keeps a list so a second Child needs no migration.
  const child = await readRecord<Child>(kv, childKey(caller.family.id, caller.family.childIds[0]));
  if (!child) throw new Error("Family has no Child record");
  return { role: caller.role, child: { id: child.id, nickname: child.nickname } };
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
  const childRecord: Child = { id: randomString(FAMILY_ID_LENGTH), nickname };
  const family: FamilyRecord = {
    id,
    parentCodeHash: await hashCode(id + parentSecret),
    childCodeHash: await hashCode(id + childSecret),
    codeVersion: 1,
    childIds: [childRecord.id],
  };
  await kv.put(childKey(id, childRecord.id), JSON.stringify(childRecord));
  await kv.put(familyKey(id), JSON.stringify(family));

  return json(201, {
    parentCode: formatCode(id, parentSecret),
    childCode: formatCode(id, childSecret),
    family: { role: "parent", child: { id: childRecord.id, nickname } } satisfies FamilyState,
  });
}

/** GET /api/family with either code → the Family state as that role sees it. */
export async function readFamily(request: Request, env: Env) {
  const caller = await authenticate(request, env.FAMILY_KV);
  return json(200, await familyState(env.FAMILY_KV, caller));
}

/** PUT /api/family/child {nickname}: Parent Code only. */
export async function renameChild(request: Request, env: Env) {
  const caller = await authenticate(request, env.FAMILY_KV);
  requireParent(caller);
  const nickname = readNickname(await readBody(request));
  const child: Child = { id: caller.family.childIds[0], nickname };
  await env.FAMILY_KV.put(childKey(caller.family.id, child.id), JSON.stringify(child));
  return json(200, await familyState(env.FAMILY_KV, caller));
}
