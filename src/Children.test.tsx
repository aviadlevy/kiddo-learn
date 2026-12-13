import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import { childRow, createFamily, createList, joinedDevice, openDevice, reopenApp } from "./test/familyApp";
import { textOf, withEmoji } from "./test/textOf";

const childrenSection = () => screen.getByRole("region", { name: "ילדים" });

/** Fills the nickname and picks the emoji in the Child form inside `scope`. */
function fillChild(scope: HTMLElement, nickname: string, emoji: string) {
  fireEvent.change(within(scope).getByLabelText(/^כינוי/), { target: { value: nickname } });
  fireEvent.click(within(scope).getByRole("radio", { name: emoji }));
}

async function addChild(nickname: string, emoji: string) {
  fireEvent.click(within(childrenSection()).getByRole("button", { name: /הוספת ילד\/ה/ }));
  const form = within(childrenSection()).getByRole("form", { name: "ילד/ה חדש/ה" });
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

    await addChild("John", "🦊");
    expect(within(childrenSection()).getAllByRole("group").map(textOf)).toEqual([
      expect.stringContaining("🧒 Jane"),
      expect.stringContaining("🦊 John"),
    ]);

    fireEvent.click(within(childRow("John")).getByRole("button", { name: "עריכה" }));
    const form = within(childrenSection()).getByRole("form", { name: "John" });
    fillChild(form, "Johnny", "🐯");
    fireEvent.click(within(form).getByRole("button", { name: "שמירה" }));
    expect(textOf(await within(childrenSection()).findByRole("group", { name: "Johnny" }))).toContain("🐯 Johnny");

    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    fireEvent.click(within(childRow("Johnny")).getByRole("button", { name: "הסרה" }));
    expect(confirm.mock.calls[0][0]).toContain("Johnny");
    expect(childRow("Johnny")).toBeTruthy();

    confirm.mockReturnValueOnce(true);
    fireEvent.click(within(childRow("Johnny")).getByRole("button", { name: "הסרה" }));
    await waitFor(() => expect(within(childrenSection()).queryByRole("group", { name: "Johnny" })).toBeNull());
    const { children } = (await (await callApi(kv)("GET", "/api/family", { code: childCode })).json()) as { children: { child: { nickname: string } }[] };
    expect(children.map((c) => c.child.nickname)).toEqual(["Jane"]);
  });

  it("adding a Child says a Grade is needed until one is picked", async () => {
    await createFamily(memoryKV());
    fireEvent.click(within(childrenSection()).getByRole("button", { name: /הוספת ילד\/ה/ }));
    const form = within(childrenSection()).getByRole("form", { name: "ילד/ה חדש/ה" });
    fillChild(form, "John", "🦊");
    expect(within(form).getByText("בחרו כיתה כדי להוסיף")).toBeTruthy();
    expect(within(form).getByRole<HTMLButtonElement>("button", { name: "הוספה" }).disabled).toBe(true);
    fireEvent.click(within(form).getByRole("radio", { name: "א׳" }));
    expect(within(form).queryByText("בחרו כיתה כדי להוסיף")).toBeNull();
    expect(within(form).getByRole<HTMLButtonElement>("button", { name: "הוספה" }).disabled).toBe(false);
  });

  it("refuses a Child with another Child's nickname and emoji, so the two can be told apart", async () => {
    await createFamily(memoryKV());
    await addChild("John", "🦊");
    fireEvent.click(within(childrenSection()).getByRole("button", { name: /הוספת ילד\/ה/ }));
    const form = within(childrenSection()).getByRole("form", { name: "ילד/ה חדש/ה" });
    fillChild(form, " john ", "🦊");
    fireEvent.click(within(form).getByRole("radio", { name: "א׳" }));
    expect(within(form).getByRole("alert").textContent).toContain("כבר יש ילד/ה עם הכינוי והאימוג'י האלה");
    expect(within(form).getByRole<HTMLButtonElement>("button", { name: "הוספה" }).disabled).toBe(true);
    // Another emoji tells them apart.
    fillChild(form, "John", "🐼");
    expect(within(form).queryByRole("alert")).toBeNull();
    fireEvent.click(within(form).getByRole("button", { name: "הוספה" }));
    await waitFor(() => expect(within(childrenSection()).getAllByRole("group", { name: "John" })).toHaveLength(2));
  });

  it("changing a Child another Parent Device removed says so and drops them from this device", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    await addChild("John", "🦊");
    const api = callApi(kv);
    const { children } = (await (await api("GET", "/api/family", { code: parentCode })).json()) as { children: { child: { id: string; nickname: string } }[] };
    const john = children.find((c) => c.child.nickname === "John")!.child.id;
    expect((await api("DELETE", `/api/family/children/${john}`, { code: parentCode })).status).toBe(200);

    fireEvent.click(within(childRow("John")).getByRole("button", { name: "עריכה" }));
    const form = within(childrenSection()).getByRole("form", { name: "John" });
    fillChild(form, "Johnny", "🐯");
    fireEvent.click(within(form).getByRole("button", { name: "שמירה" }));
    expect((await within(childrenSection()).findByRole("alert")).textContent).toBe("לא נמצא, אולי זה נמחק בינתיים");
    await waitFor(() => expect(within(childrenSection()).queryByRole("form", { name: "John" })).toBeNull());
    expect(within(childrenSection()).getAllByRole("group").map((g) => g.getAttribute("aria-label"))).toEqual(["Jane"]);
  });

  it("the last Child can't be removed", async () => {
    await createFamily(memoryKV());
    expect(within(childRow("Jane")).queryByRole("button", { name: "הסרה" })).toBeNull();
  });

  it("creating a Family names its first Child with the emoji the Parent picked", async () => {
    openDevice(memoryKV());
    const form = screen.getByRole("form", { name: "יצירת משפחה" });
    fillChild(form, "Jane", "🐼");
    fireEvent.click(within(form).getByRole("radio", { name: "א׳" }));
    fireEvent.click(screen.getByRole("button", { name: "צרו משפחה" }));
    expect(textOf(await within(await screen.findByRole("region", { name: "ילדים" })).findByRole("group", { name: "Jane" }))).toContain("🐼 Jane");
  });

  it("a Play Device has no Children section", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    await joinedDevice(kv, childCode, "/settings");
    await screen.findByText(/המכשיר של Jane/);
    expect(screen.queryByRole("region", { name: "ילדים" })).toBeNull();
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
    await addChild("John", "🦊");
    expect(activeListOf("Jane").selectedOptions[0].textContent).toBe("🌍 כל המילים");

    await setActiveList("Jane", "Test");
    await setActiveList("John", "Pets");
    fireEvent.click(lockOf("John"));
    await waitFor(() => expect(lockOf("John").checked).toBe(true));
    expect(lockOf("Jane").checked).toBe(false);

    const { children, lists } = await readChildren(kv, parentCode);
    const idOf = (name: string) => lists.find((l) => l.name === name)!.id;
    expect(children.map((c) => c.child)).toMatchObject([
      { activeListId: idOf("Test"), listLocked: false },
      { activeListId: idOf("Pets"), listLocked: true },
    ]);

    // A Play Device that joins plays as the first Child until another is picked.
    await joinedDevice(kv, childCode, "/english");
    expect(textOf(await screen.findByRole("status", { name: "רשימה פעילה" }))).toBe("📝 מתרגלים: Test (2 מילים)");
  });

  it("refuses a list with too few Words as a Child's Active List, showing why", async () => {
    const kv = memoryKV();
    await createFamily(kv);
    await createList("Short", ["Dog"]);
    const option = within(activeListOf("Jane")).getByRole<HTMLOptionElement>("option", { name: "Short" });
    fireEvent.change(activeListOf("Jane"), { target: { value: option.value } });
    expect((await within(childrenSection()).findByRole("alert")).textContent).toMatch(/לפחות 2 מילים/);
    expect(activeListOf("Jane").selectedOptions[0].textContent).toBe("🌍 כל המילים");
  });

  it("each row shows that Child's latest Mock Test Result on their Active List", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    await createList("Test", ["Dog", "Cat"]);
    await addChild("John", "🦊");
    await setActiveList("John", "Test");
    const { children, lists } = await readChildren(kv, childCode);
    await callApi(kv)("PUT", "/api/family/mock-test", { code: childCode, body: JSON.stringify({ childId: children[1].child.id, listId: lists[0].id, score: 1, total: 2, wrong: ["dog"] }) });

    reopenApp(kv, "/settings");
    await waitFor(() => expect(textOf(within(childRow("John")).getByText(withEmoji(/📊/)))).toMatch(/^📊 1\/2 · \d{4}-\d{2}-\d{2} · ❌ Dog$/));
    expect(within(childRow("Jane")).queryByText(withEmoji(/📊/))).toBeNull();
  });
});
