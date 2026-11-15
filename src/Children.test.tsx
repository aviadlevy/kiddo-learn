import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import { createFamily, joinedDevice, openDevice, reopenApp } from "./test/familyApp";

const childrenSection = () => screen.getByRole("region", { name: "Children" });
const childRow = (nickname: string) => within(childrenSection()).getByRole("group", { name: nickname });

/** Fills the nickname and picks the emoji in the Child form inside `scope`. */
function fillChild(scope: HTMLElement, nickname: string, emoji: string) {
  fireEvent.change(within(scope).getByLabelText(/^כינוי/), { target: { value: nickname } });
  fireEvent.click(within(scope).getByRole("radio", { name: emoji }));
}

async function addChild(nickname: string, emoji: string) {
  fireEvent.click(within(childrenSection()).getByRole("button", { name: /הוספת ילד\/ה/ }));
  const form = within(childrenSection()).getByRole("form", { name: "New Child" });
  fillChild(form, nickname, emoji);
  fireEvent.click(within(form).getByRole("button", { name: "הוספה" }));
  await within(childrenSection()).findByRole("group", { name: nickname });
}

describe("Parent manages Children", () => {
  afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

  it("a Parent adds a second Child and sees both, renames one, and removes one after confirming", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);

    await addChild("Tom", "🦊");
    expect(within(childrenSection()).getAllByRole("group").map((g) => g.textContent)).toEqual([
      expect.stringContaining("🧒 Noa"),
      expect.stringContaining("🦊 Tom"),
    ]);

    fireEvent.click(within(childRow("Tom")).getByRole("button", { name: "עריכה" }));
    const form = within(childrenSection()).getByRole("form", { name: "Tom" });
    fillChild(form, "Tommy", "🐯");
    fireEvent.click(within(form).getByRole("button", { name: "שמירה" }));
    expect((await within(childrenSection()).findByRole("group", { name: "Tommy" })).textContent).toContain("🐯 Tommy");

    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    fireEvent.click(within(childRow("Tommy")).getByRole("button", { name: "הסרה" }));
    expect(confirm.mock.calls[0][0]).toContain("Tommy");
    expect(childRow("Tommy")).toBeTruthy();

    confirm.mockReturnValueOnce(true);
    fireEvent.click(within(childRow("Tommy")).getByRole("button", { name: "הסרה" }));
    await waitFor(() => expect(within(childrenSection()).queryByRole("group", { name: "Tommy" })).toBeNull());
    const { children } = (await (await callApi(kv)("GET", "/api/family", { code: childCode })).json()) as { children: { child: { nickname: string } }[] };
    expect(children.map((c) => c.child.nickname)).toEqual(["Noa"]);
  });

  it("the last Child can't be removed", async () => {
    await createFamily(memoryKV());
    expect(within(childRow("Noa")).queryByRole("button", { name: "הסרה" })).toBeNull();
  });

  it("creating a Family names its first Child with the emoji the Parent picked", async () => {
    openDevice(memoryKV());
    fillChild(screen.getByRole("form", { name: "Create a Family" }), "Noa", "🐼");
    fireEvent.click(screen.getByRole("button", { name: "צרו משפחה" }));
    expect((await within(await screen.findByRole("region", { name: "Children" })).findByRole("group", { name: "Noa" })).textContent).toContain("🐼 Noa");
  });

  it("an existing Child saved without an emoji shows the default one", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    const familyId = parentCode.replace(/-/g, "").slice(0, 8);
    const [key, record] = (await Promise.all(kv.keys().filter((k) => k.startsWith(`family:${familyId}:child:`)).map(async (k) => [k, JSON.parse((await kv.get(k))!)] as const)))[0];
    // As saved before Children had emoji.
    await kv.put(key, JSON.stringify({ id: record.id, nickname: "Noa", activeListId: null, listLocked: false }));
    reopenApp(kv, "/settings");
    expect((await within(await screen.findByRole("region", { name: "Children" })).findByRole("group", { name: "Noa" })).textContent).toContain("🧒 Noa");
  });

  it("a Play Device has no Children section", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    await joinedDevice(kv, childCode, "/settings");
    await screen.findByText(/המכשיר של Noa/);
    expect(screen.queryByRole("region", { name: "Children" })).toBeNull();
  });
});
