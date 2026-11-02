/// <reference types="node" />
/** Self-hosting: serves the built app and the Pages Functions from plain Node, with Workers KV kept as files. */
import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import type { KV } from "./types";
import { findRoute } from "./routes";
import { MAX_BODY_BYTES } from "./validation";

/** Workers KV as one file per key in `dir` (which must exist); a write lands whole or not at all. */
export function fileKV(dir: string): KV {
  // Dots are encoded too, so no key can name "." or "..", nor end in a temp file's ".tmp".
  const file = (key: string) => join(dir, encodeURIComponent(key).replace(/\./g, "%2E"));
  return {
    get: (key) => readFile(file(key), "utf8").catch((error) => (error.code === "ENOENT" ? null : Promise.reject(error))),
    put: async (key, value) => {
      const temp = `${file(key)}.${randomUUID()}.tmp`;
      await writeFile(temp, value);
      await rename(temp, file(key));
    },
    delete: (key) => rm(file(key), { force: true }),
  };
}

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
};

/** A request listener serving `distDir` (unknown paths get index.html, as on Pages) and /api from the Functions. */
export function createApp({ distDir, kv }: { distDir: string; kv: KV }) {
  const root = resolve(distDir);
  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const url = new URL(req.url ?? "/", "http://local");
      if (url.pathname.startsWith("/api/")) await sendApi(req, res, url, kv);
      else await sendStatic(res, root, url.pathname);
    } catch (error) {
      console.error(req.method, req.url, error);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  };
}

async function sendApi(req: IncomingMessage, res: ServerResponse, url: URL, kv: KV) {
  const method = req.method ?? "GET";
  const route = findRoute(method, url.pathname);
  if (!route) return void res.writeHead(404).end();
  const body = method === "GET" || method === "HEAD" ? undefined : await readCapped(req);
  if (body === null) return void res.writeHead(413).end();
  const headers = new Headers();
  for (let i = 0; i < req.rawHeaders.length; i += 2) headers.append(req.rawHeaders[i], req.rawHeaders[i + 1]);
  const request = new Request(url, { method, headers, body });
  const response = await route.handler({ request, env: { FAMILY_KV: kv }, params: route.params });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

/** The request body, or null once it passes the API's size limit, so an endless body never fills memory. */
async function readCapped(req: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function sendStatic(res: ServerResponse, root: string, pathname: string) {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return void res.writeHead(400).end();
  }
  const target = resolve(root, `.${decoded}`);
  if (target !== root && !target.startsWith(root + sep)) return void res.writeHead(404).end();
  const found = await stat(target).catch(() => null);
  const file = found?.isFile() ? target : join(root, "index.html");
  res.writeHead(200, { "Content-Type": CONTENT_TYPES[extname(file)] ?? "application/octet-stream" });
  res.end(await readFile(file));
}
