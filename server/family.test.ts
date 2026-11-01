// @vitest-environment node
import { describe, it, expect } from "vitest";
import { memoryKV, callApi } from "./testServer";

async function createFamily(api: ReturnType<typeof callApi>, nickname = "Noa") {
  const res = await api("POST", "/api/family", { body: JSON.stringify({ nickname }) });
  expect(res.status).toBe(201);
  return (await res.json()) as { parentCode: string; childCode: string };
}

describe("Family sync API", () => {
  it("creates a Family that either code can read", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);

    const asParent = await api("GET", "/api/family", { code: parentCode });
    expect(await asParent.json()).toMatchObject({ role: "parent", child: { nickname: "Noa" } });
    const asChild = await api("GET", "/api/family", { code: childCode });
    expect(await asChild.json()).toMatchObject({ role: "child", child: { nickname: "Noa" } });
  });

  it("accepts a typed code with spaces and capitals", async () => {
    const api = callApi(memoryKV());
    const { childCode } = await createFamily(api);
    const typed = ` ${childCode.toUpperCase().replace(/-/g, " ")} `;
    expect((await api("GET", "/api/family", { code: typed })).status).toBe(200);
  });

  it.each([
    ["no code", undefined],
    ["a malformed code", "nope"],
    ["a code for no Family", "aaaa-aaaa-aaaa-aaaa-aaaa-aaaa-aaaa"],
  ])("rejects %s", async (_, code) => {
    const api = callApi(memoryKV());
    await createFamily(api);
    expect((await api("GET", "/api/family", { code })).status).toBe(401);
  });

  it("rejects a wrong secret for a real Family", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    const forged = parentCode.slice(0, -1) + (parentCode.endsWith("0") ? "1" : "0");
    expect((await api("GET", "/api/family", { code: forged })).status).toBe(401);
  });

  it("lets the Parent Code rename the Child, and the Child Device sees it", async () => {
    const api = callApi(memoryKV());
    const { parentCode, childCode } = await createFamily(api);
    const res = await api("PUT", "/api/family/child", { code: parentCode, body: JSON.stringify({ nickname: "Noush" }) });
    expect(res.status).toBe(200);
    expect(await (await api("GET", "/api/family", { code: childCode })).json()).toMatchObject({ child: { nickname: "Noush" } });
  });

  it("refuses Parent data writes with the Child Code", async () => {
    const api = callApi(memoryKV());
    const { childCode } = await createFamily(api);
    const res = await api("PUT", "/api/family/child", { code: childCode, body: JSON.stringify({ nickname: "Boss" }) });
    expect(res.status).toBe(403);
    expect(await (await api("GET", "/api/family", { code: childCode })).json()).toMatchObject({ child: { nickname: "Noa" } });
  });

  it.each([
    ["not JSON", "{nope", 400],
    ["a JSON array", "[]", 400],
    ["a missing nickname", "{}", 400],
    ["a blank nickname", JSON.stringify({ nickname: "   " }), 400],
    ["an over-long nickname", JSON.stringify({ nickname: "x".repeat(31) }), 400],
    ["a nickname that is not text", JSON.stringify({ nickname: 7 }), 400],
    ["an oversized body", JSON.stringify({ nickname: "Noa", pad: "x".repeat(5000) }), 413],
  ])("rejects a create with %s", async (_, body, status) => {
    const api = callApi(memoryKV());
    const res = await api("POST", "/api/family", { body });
    expect(res.status).toBe(status);
    expect(Object.keys(await res.json())).toEqual(["error"]);
  });

  it("rejects an oversized body by its declared length before reading it", async () => {
    const api = callApi(memoryKV());
    const res = await api("POST", "/api/family", { body: "{}", headers: { "Content-Length": "999999" } });
    expect(res.status).toBe(413);
  });

  it("never returns the code hashes", async () => {
    const api = callApi(memoryKV());
    const { parentCode } = await createFamily(api);
    expect(await (await api("GET", "/api/family", { code: parentCode })).text()).not.toMatch(/hash|[0-9a-f]{64}/i);
  });
});
