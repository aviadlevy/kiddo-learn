import type { Context, KV } from "./family";
import { findRoute } from "./routes";

/** Workers KV held in memory, for tests. `keys` lists what is stored, to check a delete left nothing behind. */
export function memoryKV(): KV & { keys(): string[] } {
  const data = new Map<string, string>();
  return {
    keys: () => [...data.keys()],
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => { data.set(key, value); },
    delete: async (key) => { data.delete(key); },
  };
}

/** Calls the Pages Functions handlers directly, as Cloudflare would route the request. */
export function callApi(kv: KV) {
  return (method: string, path: string, { body, code, headers = {} }: { body?: string; code?: string; headers?: Record<string, string> } = {}) => {
    const route = findRoute(method, path);
    if (!route) return Promise.resolve(new Response(null, { status: 404 }));
    const request = new Request(`http://local${path}`, {
      method,
      body,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(code ? { Authorization: `Bearer ${code}` } : {}), ...headers },
    });
    return route.handler({ request, env: { FAMILY_KV: kv }, params: route.params });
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
