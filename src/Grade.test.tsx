import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { childRow, createFamily, joinedDevice, openDevice, reopenApp } from "./test/familyApp";

const childrenSection = () => screen.getByRole("region", { name: "ילדים" });
const gradePicker = (scope: HTMLElement = document.body) => within(scope).getByRole("radiogroup", { name: "כיתה" });
const pickGrade = (scope: HTMLElement, letter: string) => fireEvent.click(within(gradePicker(scope)).getByRole("radio", { name: letter }));
const shownGrade = () => screen.findByRole("status", { name: "כיתה" });

type Read = { children: { child: { id: string; nickname: string; grade?: number } }[] };
const readChildren = async (kv: KV, code: string) => ((await (await callApi(kv)("GET", "/api/family", { code })).json()) as Read).children.map((c) => c.child);

/** A Play Device that picked `nickname` as its Playing Child, on `route`. */
async function playDeviceAs(kv: KV, childCode: string, nickname: string, route: string) {
  openDevice(kv, `/join#${childCode}`);
  fireEvent.click(within(await screen.findByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: new RegExp(nickname) }));
  reopenApp(kv, route);
}

describe("Grade in Settings", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("creating a Family needs the first Child's Grade, and saves it", async () => {
    const kv = memoryKV();
    openDevice(kv);
    const form = screen.getByRole("form", { name: "יצירת משפחה" });
    fireEvent.change(within(form).getByLabelText("כינוי הילד/ה"), { target: { value: "Jane" } });
    const create = within(form).getByRole<HTMLButtonElement>("button", { name: "צרו משפחה" });
    expect(create.disabled).toBe(true);
    pickGrade(form, "ב׳");
    fireEvent.click(create);
    expect((await within(await screen.findByRole("region", { name: "ילדים" })).findByRole("group", { name: "Jane" })).textContent).toContain("כיתה ב׳");
    const parentCode = within(screen.getByRole("figure", { name: "קוד הורה" })).getByText(/^[0-9a-z]{4}-/).textContent!;
    expect(await readChildren(kv, parentCode)).toMatchObject([{ nickname: "Jane", grade: 2 }]);
  });

  it("adding a Child needs a Grade; editing changes it, and the Play Device's Math hub plays the new one", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);

    fireEvent.click(within(childrenSection()).getByRole("button", { name: /הוספת ילד\/ה/ }));
    const form = within(childrenSection()).getByRole("form", { name: "ילד/ה חדש/ה" });
    fireEvent.change(within(form).getByLabelText(/^כינוי/), { target: { value: "John" } });
    expect(within(form).getByRole<HTMLButtonElement>("button", { name: "הוספה" }).disabled).toBe(true);
    pickGrade(form, "א׳");
    fireEvent.click(within(form).getByRole("button", { name: "הוספה" }));
    expect((await within(childrenSection()).findByRole("group", { name: "John" })).textContent).toContain("כיתה א׳");

    fireEvent.click(within(childRow("John")).getByRole("button", { name: "עריכה" }));
    const edit = within(childrenSection()).getByRole("form", { name: "John" });
    expect(within(gradePicker(edit)).getByRole("radio", { name: "א׳" }).getAttribute("aria-checked")).toBe("true");
    pickGrade(edit, "ד׳");
    fireEvent.click(within(edit).getByRole("button", { name: "שמירה" }));
    await waitFor(() => expect(childRow("John").textContent).toContain("כיתה ד׳"));

    await playDeviceAs(kv, childCode, "John", "/math");
    expect((await shownGrade()).textContent).toBe("כיתה ד׳");
    expect(screen.queryByRole("radiogroup", { name: "כיתה" })).toBeNull();
  });
});

/** A Family created before Grades: its first Child, Jane, has none. */
async function gradelessFamily(kv: KV) {
  const res = await callApi(kv)("POST", "/api/family", { body: JSON.stringify({ nickname: "Jane" }) });
  return (await res.json()) as { parentCode: string; childCode: string };
}

describe("The Math hub's Grade", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("a Playing Child without a Grade on a Play Device is told to ask a parent", async () => {
    const kv = memoryKV();
    const { childCode } = await gradelessFamily(kv);
    await joinedDevice(kv, childCode, "/math");
    expect(await screen.findByText("בקשו מהורה לבחור כיתה")).toBeTruthy();
    expect(screen.queryByRole("radiogroup", { name: "כיתה" })).toBeNull();
  });

  it("on a Parent Device, a Playing Child without a Grade gets the selector right on the hub, which saves their Grade", async () => {
    const kv = memoryKV();
    const { parentCode } = await gradelessFamily(kv);
    await joinedDevice(kv, parentCode, "/math");
    fireEvent.click(screen.getByRole("button", { name: /^משחק\/ת עכשיו/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: /Jane/ }));

    pickGrade(await screen.findByRole("region", { name: "חשבון" }), "ב׳");
    expect((await shownGrade()).textContent).toBe("כיתה ב׳");
    expect(screen.queryByText("בקשו מהורה לבחור כיתה")).toBeNull();
    expect(await readChildren(kv, parentCode)).toMatchObject([{ nickname: "Jane", grade: 2 }]);
  });

  it("a Guest Device picks a Grade on the hub, and the device remembers it", async () => {
    const kv = memoryKV();
    openDevice(kv, "/math");
    pickGrade(screen.getByRole("region", { name: "חשבון" }), "ו׳");
    expect((await shownGrade()).textContent).toBe("כיתה ו׳");

    reopenApp(kv, "/math");
    expect((await shownGrade()).textContent).toBe("כיתה ו׳");
    expect(within(gradePicker()).getByRole("radio", { name: "ו׳" }).getAttribute("aria-checked")).toBe("true");
  });

  it.each([
    { link: "/math/add-subtract-10", letter: "א׳", page: "חיבור וחיסור עד 10" },
    { link: "/math/clock", letter: "ב׳", page: "שיעור השעון" },
  ])("a link to $link on a device with no Grade continues there once $letter is picked", async ({ link, letter, page }) => {
    openDevice(memoryKV(), link);
    pickGrade(screen.getByRole("region", { name: "חשבון" }), letter);
    await screen.findByRole("region", { name: page });
    expect(window.location.pathname).toBe(link);
  });

  it("a Topic link on a device with no Grade stays on the hub when the picked Grade doesn't play it", async () => {
    openDevice(memoryKV(), "/math/add-subtract-10");
    pickGrade(screen.getByRole("region", { name: "חשבון" }), "ד׳");
    expect((await shownGrade()).textContent).toBe("כיתה ד׳");
    // The hub shows the Grade, then goes to the Topic, which sends the device back: a busy test run can catch it on the Topic.
    await waitFor(() => expect(window.location.pathname).toBe("/math"));
  });

  it("a Guest Device whose storage refuses writes still plays the Grade it picked", async () => {
    openDevice(memoryKV(), "/math");
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("full", "QuotaExceededError"); });
    try {
      pickGrade(screen.getByRole("region", { name: "חשבון" }), "ד׳");
      expect((await shownGrade()).textContent).toBe("כיתה ד׳");
    } finally {
      setItem.mockRestore();
    }
  });

  it("a Parent Device with no Playing Child picks a Grade on the hub without changing any Child's", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    reopenApp(kv, "/math");
    pickGrade(screen.getByRole("region", { name: "חשבון" }), "ג׳");
    expect((await shownGrade()).textContent).toBe("כיתה ג׳");

    reopenApp(kv, "/math");
    expect((await shownGrade()).textContent).toBe("כיתה ג׳");
    expect(await readChildren(kv, parentCode)).toMatchObject([{ nickname: "Jane", grade: 1 }]);
  });
});
