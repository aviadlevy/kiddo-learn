// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp, fileKV } from "./node";

let dir: string;
let dataDir: string;
let server: Server;
let base: string;

function listen(app: ReturnType<typeof createApp>) {
  return new Promise<Server>((done) => {
    const s = createServer(app).listen(0, "127.0.0.1", () => done(s));
  });
}
const close = (s: Server) => new Promise((done) => s.close(done));

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "english-fun-"));
  await mkdir(join(dir, "dist", "assets"), { recursive: true });
  await writeFile(join(dir, "dist", "index.html"), "<p>app</p>");
  await writeFile(join(dir, "dist", "assets", "app.js"), "run()");
  await writeFile(join(dir, "dist", "assets", "wrong.m4a"), "aac");
  await writeFile(join(dir, "dist", "assets", "dog.webp"), "webp");
  await writeFile(join(dir, "secret.txt"), "outside dist");
  dataDir = join(dir, "data");
  await mkdir(dataDir);
  server = await listen(createApp({ distDir: join(dir, "dist"), kv: fileKV(dataDir) }));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await close(server);
  await rm(dir, { recursive: true, force: true });
});

describe("self-hosted server", () => {
  it("serves files from dist, and index.html for any other path", async () => {
    const asset = await fetch(`${base}/assets/app.js`);
    expect(asset.headers.get("content-type")).toContain("text/javascript");
    expect(await asset.text()).toBe("run()");
    expect(asset.headers.get("cache-control")).toContain("immutable");
    expect(await (await fetch(`${base}/settings`)).text()).toBe("<p>app</p>");
  });

  it("answers 404 for an asset that isn't there, as an old build's file after a deploy", async () => {
    const response = await fetch(`${base}/assets/pandi-old.m4a`);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("");
  });

  it.each([["wrong.m4a", "audio/mp4"], ["dog.webp", "image/webp"]])("serves %s as %s", async (file, type) => {
    expect((await fetch(`${base}/assets/${file}`)).headers.get("content-type")).toBe(type);
  });

  it("never serves a file outside dist", async () => {
    const response = await fetch(`${base}/..%2fsecret.txt`);
    expect(response.status).toBe(404);
  });

  it("keeps a Family on disk, so a restarted server still knows its codes", async () => {
    const created = await fetch(`${base}/api/family`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nickname: "Jane" }) });
    expect(created.status).toBe(201);
    const { childCode } = await created.json();

    const restarted = await listen(createApp({ distDir: join(dir, "dist"), kv: fileKV(dataDir) }));
    const read = await fetch(`http://127.0.0.1:${(restarted.address() as AddressInfo).port}/api/family`, { headers: { Authorization: `Bearer ${childCode}` } });
    await close(restarted);
    expect(read.status).toBe(200);
    expect((await read.json()).children[0].child.nickname).toBe("Jane");
  });

  it("rejects an oversized body before reading it all, with the API's JSON error", async () => {
    const response = await fetch(`${base}/api/family`, { method: "POST", body: "x".repeat(100_000) });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({ error: "Body too large" });
  });

  it("stores a key far longer than a file name allows, and deletes it", async () => {
    const kv = fileKV(dataDir);
    const key = `family:abc:child:def:progress:${"ש".repeat(60)}`;
    await kv.put(key, "1");
    expect(await kv.get(key)).toBe("1");
    await kv.delete(key);
    expect(await kv.get(key)).toBeNull();
  });

  it("answers 404 for an unknown API route", async () => {
    expect((await fetch(`${base}/api/nope`)).status).toBe(404);
  });
});
