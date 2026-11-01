import type { Env, KV } from "./family";
import * as family from "../functions/api/family/index";
import * as child from "../functions/api/family/child";

/** Workers KV held in memory, for tests. */
export function memoryKV(): KV {
  const data = new Map<string, string>();
  return {
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => { data.set(key, value); },
  };
}

type Handler = (ctx: { request: Request; env: Env }) => Promise<Response>;
const routes: Record<string, Record<string, Handler | undefined>> = {
  "/api/family": { GET: family.onRequestGet, POST: family.onRequestPost },
  "/api/family/child": { PUT: child.onRequestPut },
};

/** Calls the Pages Functions handlers directly, as Cloudflare would route the request. */
export function callApi(kv: KV) {
  return (method: string, path: string, { body, code, headers = {} }: { body?: string; code?: string; headers?: Record<string, string> } = {}) => {
    const handler = routes[path]?.[method];
    if (!handler) return Promise.resolve(new Response(null, { status: 404 }));
    const request = new Request(`http://local${path}`, {
      method,
      body,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(code ? { Authorization: `Bearer ${code}` } : {}), ...headers },
    });
    return handler({ request, env: { FAMILY_KV: kv } });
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
