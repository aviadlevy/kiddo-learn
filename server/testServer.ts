import type { Context, KV } from "./family";
import * as family from "../functions/api/family/index";
import * as child from "../functions/api/family/child";
import * as active from "../functions/api/family/active";
import * as progress from "../functions/api/family/progress";
import * as mockTest from "../functions/api/family/mock-test";
import * as codes from "../functions/api/family/codes";
import * as lists from "../functions/api/family/lists/index";
import * as list from "../functions/api/family/lists/[id]";
import * as words from "../functions/api/family/words";
import * as progressMove from "../functions/api/family/progress/move";

/** Workers KV held in memory, for tests. */
export function memoryKV(): KV {
  const data = new Map<string, string>();
  return {
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => { data.set(key, value); },
    delete: async (key) => { data.delete(key); },
  };
}

type Handler = (ctx: Context) => Promise<Response>;
/** Pages Functions file routing: a `[id]` file matches one path segment. */
const routes: [RegExp, Record<string, Handler | undefined>][] = [
  [/^\/api\/family$/, { GET: family.onRequestGet, POST: family.onRequestPost }],
  [/^\/api\/family\/child$/, { PUT: child.onRequestPut }],
  [/^\/api\/family\/active$/, { PUT: active.onRequestPut }],
  [/^\/api\/family\/progress$/, { PUT: progress.onRequestPut }],
  [/^\/api\/family\/mock-test$/, { PUT: mockTest.onRequestPut }],
  [/^\/api\/family\/codes$/, { POST: codes.onRequestPost }],
  [/^\/api\/family\/lists$/, { POST: lists.onRequestPost }],
  [/^\/api\/family\/words$/, { PUT: words.onRequestPut }],
  [/^\/api\/family\/progress\/move$/, { PUT: progressMove.onRequestPut }],
  [/^\/api\/family\/lists\/(?<id>[^/]+)$/, { PUT: list.onRequestPut, DELETE: list.onRequestDelete }],
];

/** Calls the Pages Functions handlers directly, as Cloudflare would route the request. */
export function callApi(kv: KV) {
  return (method: string, path: string, { body, code, headers = {} }: { body?: string; code?: string; headers?: Record<string, string> } = {}) => {
    const route = routes.map(([pattern, handlers]) => ({ match: pattern.exec(path), handlers })).find((r) => r.match);
    const handler = route?.handlers[method];
    if (!route?.match || !handler) return Promise.resolve(new Response(null, { status: 404 }));
    const request = new Request(`http://local${path}`, {
      method,
      body,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(code ? { Authorization: `Bearer ${code}` } : {}), ...headers },
    });
    return handler({ request, env: { FAMILY_KV: kv }, params: { ...route.match.groups } });
  };
}

/** A `fetch` for the app that answers /api requests from the handlers, so app tests run against the real server logic. */
export function fakeFetch(kv: KV = memoryKV()): typeof fetch {
  const api = callApi(kv);
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    const auth = headers.get("Authorization")?.replace(/^Bearer /, "");
    return api(init?.method ?? "GET", String(input), { body: init?.body as string | undefined, code: auth });
  };
}
