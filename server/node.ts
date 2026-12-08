/// <reference types="node" />
/** Self-hosting: serves the built app and the Pages Functions from plain Node, with Workers KV kept as files. */
import type { IncomingMessage, ServerResponse } from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import type { KV } from "./types";
import { handle } from "./family";
import { findRoute } from "./routes";
import { HttpError, MAX_ACTIVITY_BODY_BYTES } from "./validation";

/** Workers KV as one file per key in `dir` (which must exist); a write lands whole or not at all. */
export function fileKV(dir: string): KV {
  // A key holds a Word, so it can outgrow a file name's 255 bytes once encoded; its hash always fits and never names a path.
  const file = (key: string) => join(dir, createHash("sha256").update(key).digest("hex"));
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
  // Pandi's voice, as audio rather than application/octet-stream, so no browser has to guess what it is.
  ".m4a": "audio/mp4",
  // Sticker art, also a CSS mask-image (the glint), where a browser may refuse an image it can't type.
  ".webp": "image/webp",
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
  const response = await handle(async () => {
    const body = method === "GET" || method === "HEAD" ? undefined : await readCapped(req);
    const headers = new Headers();
    for (let i = 0; i < req.rawHeaders.length; i += 2) headers.append(req.rawHeaders[i], req.rawHeaders[i + 1]);
    return route.handler({ request: new Request(url, { method, headers, body }), env: { FAMILY_KV: kv }, params: route.params });
  });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}

/** The request body; stops reading once it passes the API's largest size limit (each endpoint then applies its own), so an endless body never fills memory. */
async function readCapped(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_ACTIVITY_BODY_BYTES) throw new HttpError(413, "Body too large");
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
  const found = await stat(target).catch((error) => (error.code === "ENOENT" || error.code === "ENOTDIR" ? null : Promise.reject(error)));
  const assets = join(root, "assets") + sep;
  // An old build's hashed file is gone after a deploy: an honest 404, never index.html passed off as audio or a picture.
  if (!found?.isFile() && target.startsWith(assets)) return void res.writeHead(404).end();
  const file = found?.isFile() ? target : join(root, "index.html");
  // Vite puts a content hash in every name under assets/, so a cached copy never goes stale.
  const cache = file.startsWith(assets) ? "public, max-age=31536000, immutable" : "no-cache";
  res.writeHead(200, { "Content-Type": CONTENT_TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": cache });
  res.end(await readFile(file));
}
