import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import { childRow, createFamily, createList, joinedDevice, openDevice, reopenApp } from "./test/familyApp";

const childrenSection = () => screen.getByRole("region", { name: "Children" });

/** Fills the nickname and picks the emoji in the Child form inside `scope`. */
function fillChild(scope: HTMLElement, nickname: string, emoji: string) {
  fireEvent.change(within(scope).getByLabelText(/^כינוי/), { target: { value: nickname } });
  fireEvent.click(within(scope).getByRole("radio", { name: emoji }));
}

async function addChild(nickname: string, emoji: string) {
  fireEvent.click(within(childrenSection()).getByRole("button", { name: /הוספת ילד\/ה/ }));
  const form = within(childrenSection()).getByRole("form", { name: "New Child" });
  fillChild(form, nickname, emoji);
  fireEvent.click(within(form).getByRole("radio", { name: "א׳" }));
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

  it("adding a Child says a Grade is needed until one is picked", async () => {
    await createFamily(memoryKV());
    fireEvent.click(within(childrenSection()).getByRole("button", { name: /הוספת ילד\/ה/ }));
    const form = within(childrenSection()).getByRole("form", { name: "New Child" });
    fillChild(form, "Tom", "🦊");
    expect(within(form).getByText("בחרו כיתה כדי להוסיף")).toBeTruthy();
    expect(within(form).getByRole<HTMLButtonElement>("button", { name: "הוספה" }).disabled).toBe(true);
    fireEvent.click(within(form).getByRole("radio", { name: "א׳" }));
    expect(within(form).queryByText("בחרו כיתה כדי להוסיף")).toBeNull();
    expect(within(form).getByRole<HTMLButtonElement>("button", { name: "הוספה" }).disabled).toBe(false);
  });

  it("refuses a Child with another Child's nickname and emoji, so the two can be told apart", async () => {
    await createFamily(memoryKV());
    await addChild("Tom", "🦊");
    fireEvent.click(within(childrenSection()).getByRole("button", { name: /הוספת ילד\/ה/ }));
    const form = within(childrenSection()).getByRole("form", { name: "New Child" });
    fillChild(form, " tom ", "🦊");
    fireEvent.click(within(form).getByRole("radio", { name: "א׳" }));
    expect(within(form).getByRole("alert").textContent).toContain("כבר יש ילד/ה עם הכינוי והאימוג'י האלה");
    expect(within(form).getByRole<HTMLButtonElement>("button", { name: "הוספה" }).disabled).toBe(true);
    // Another emoji tells them apart.
    fillChild(form, "Tom", "🐼");
    expect(within(form).queryByRole("alert")).toBeNull();
    fireEvent.click(within(form).getByRole("button", { name: "הוספה" }));
    await waitFor(() => expect(within(childrenSection()).getAllByRole("group", { name: "Tom" })).toHaveLength(2));
  });

  it("changing a Child another Parent Device removed says so and drops them from this device", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    await addChild("Tom", "🦊");
    const api = callApi(kv);
    const { children } = (await (await api("GET", "/api/family", { code: parentCode })).json()) as { children: { child: { id: string; nickname: string } }[] };
    const tom = children.find((c) => c.child.nickname === "Tom")!.child.id;
    expect((await api("DELETE", `/api/family/children/${tom}`, { code: parentCode })).status).toBe(200);

    fireEvent.click(within(childRow("Tom")).getByRole("button", { name: "עריכה" }));
    const form = within(childrenSection()).getByRole("form", { name: "Tom" });
    fillChild(form, "Tommy", "🐯");
    fireEvent.click(within(form).getByRole("button", { name: "שמירה" }));
    expect((await within(childrenSection()).findByRole("alert")).textContent).toBe("לא נמצא, אולי זה נמחק בינתיים");
    await waitFor(() => expect(within(childrenSection()).queryByRole("form", { name: "Tom" })).toBeNull());
    expect(within(childrenSection()).getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["Noa"]);
  });

  it("the last Child can't be removed", async () => {
    await createFamily(memoryKV());
    expect(within(childRow("Noa")).queryByRole("button", { name: "הסרה" })).toBeNull();
  });

  it("creating a Family names its first Child with the emoji the Parent picked", async () => {
    openDevice(memoryKV());
    const form = screen.getByRole("form", { name: "Create a Family" });
    fillChild(form, "Noa", "🐼");
    fireEvent.click(within(form).getByRole("radio", { name: "א׳" }));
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

const activeListOf = (nickname: string) => within(childRow(nickname)).getByRole<HTMLSelectElement>("combobox", { name: "רשימה פעילה" });
const lockOf = (nickname: string) => within(childRow(nickname)).getByRole<HTMLInputElement>("checkbox", { name: /נעילת הרשימה הפעילה/ });

/** Picks `listName` as the Child's Active List in their row, and waits for the server to take it. */
async function setActiveList(nickname: string, listName: string) {
  const option = within(activeListOf(nickname)).getByRole<HTMLOptionElement>("option", { name: listName });
  fireEvent.change(activeListOf(nickname), { target: { value: option.value } });
  await waitFor(() => expect(activeListOf(nickname).selectedOptions[0].textContent).toBe(listName));
}

type ChildRead = { child: { id: string; activeListId: string | null; listLocked: boolean } };
const readChildren = async (kv: ReturnType<typeof memoryKV>, code: string) =>
  ((await (await callApi(kv)("GET", "/api/family", { code })).json()) as { children: ChildRead[]; lists: { id: string; name: string }[] });

describe("Each Child's Active List", () => {
  afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

  it("a Parent sets different Active Lists and locks for two Children in their rows; the Play Device plays its Playing Child's own", async () => {
    const kv = memoryKV();
    const { childCode, parentCode } = await createFamily(kv);
    await createList("Test", ["Dog", "Cat"]);
    await createList("Pets", ["Dog", "Cat", "Sun"]);
    await addChild("Tom", "🦊");
    expect(activeListOf("Noa").selectedOptions[0].textContent).toBe("🌍 כל המילים");

    await setActiveList("Noa", "Test");
    await setActiveList("Tom", "Pets");
    fireEvent.click(lockOf("Tom"));
    await waitFor(() => expect(lockOf("Tom").checked).toBe(true));
    expect(lockOf("Noa").checked).toBe(false);

    const { children, lists } = await readChildren(kv, parentCode);
    const idOf = (name: string) => lists.find((l) => l.name === name)!.id;
    expect(children.map((c) => c.child)).toMatchObject([
      { activeListId: idOf("Test"), listLocked: false },
      { activeListId: idOf("Pets"), listLocked: true },
    ]);

    // Until a Play Device can switch Children, it plays as the first Child.
    await joinedDevice(kv, childCode, "/english");
    expect((await screen.findByRole("status", { name: "Active List" })).textContent).toBe("📝 Practising: Test (2 words)");
  });

  it("refuses a list with too few Words as a Child's Active List, showing why", async () => {
    const kv = memoryKV();
    await createFamily(kv);
    await createList("Short", ["Dog"]);
    const option = within(activeListOf("Noa")).getByRole<HTMLOptionElement>("option", { name: "Short" });
    fireEvent.change(activeListOf("Noa"), { target: { value: option.value } });
    expect((await within(childrenSection()).findByRole("alert")).textContent).toMatch(/לפחות 2 מילים/);
    expect(activeListOf("Noa").selectedOptions[0].textContent).toBe("🌍 כל המילים");
  });

  it("each row shows that Child's latest Mock Test Result on their Active List", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    await createList("Test", ["Dog", "Cat"]);
    await addChild("Tom", "🦊");
    await setActiveList("Tom", "Test");
    const { children, lists } = await readChildren(kv, childCode);
    await callApi(kv)("PUT", "/api/family/mock-test", { code: childCode, body: JSON.stringify({ childId: children[1].child.id, listId: lists[0].id, score: 1, total: 2, wrong: ["dog"] }) });

    reopenApp(kv, "/settings");
    await waitFor(() => expect(within(childRow("Tom")).getByText(/📊/).textContent).toMatch(/^📊 1\/2 · \d{4}-\d{2}-\d{2} · ❌ Dog$/));
    expect(within(childRow("Noa")).queryByText(/📊/)).toBeNull();
  });
});
