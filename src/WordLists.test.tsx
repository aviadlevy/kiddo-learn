import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent, within } from "@testing-library/react";
import App from "./App";
import { createDeviceTransport } from "./family/transport";
import { fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";

/** One phone: its own device storage, talking to the shared fake server. */
function openDevice(kv: KV, route = "/settings") {
  cleanup();
  localStorage.clear();
  window.history.pushState({}, "", route);
  return render(<App transport={createDeviceTransport(fakeFetch(kv))} />);
}

/** Reopens the app on the same phone, keeping its device storage. */
function reopenApp(kv: KV, route: string) {
  cleanup();
  window.history.pushState({}, "", route);
  return render(<App transport={createDeviceTransport(fakeFetch(kv))} />);
}

/** A Parent Device that created a Family; returns the Child Code for the Child's phone. */
async function parentDevice(kv: KV) {
  openDevice(kv);
  fireEvent.change(screen.getByLabelText("כינוי הילד/ה"), { target: { value: "Noa" } });
  fireEvent.click(screen.getByRole("button", { name: "צרו משפחה" }));
  const figure = await screen.findByRole("figure", { name: "Child Code" });
  return within(figure).getByTestId("code").textContent!;
}

async function childDevice(kv: KV, childCode: string, route: string) {
  openDevice(kv, `/join#${childCode}`);
  await screen.findByText(/שלום Noa/);
  reopenApp(kv, route);
}

const listsSection = () => screen.getByRole("region", { name: "Word Lists" });
const listRow = (name: string) => within(listsSection()).getByRole("group", { name });

/** Creates a Word List on the Parent Device by ticking Words in the review screen. */
async function createList(name: string, words: string[], { search = true } = {}) {
  fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
  fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: name } });
  for (const word of words) {
    if (search) fireEvent.change(screen.getByLabelText("חיפוש"), { target: { value: word } });
    fireEvent.click(screen.getByRole("checkbox", { name: word }));
  }
  fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
  await within(listsSection()).findByRole("group", { name });
}

async function makeActive(name: string) {
  fireEvent.click(within(listRow(name)).getByRole("button", { name: "הפעלה" }));
}

const banner = () => screen.queryByRole("status", { name: "Active List" })?.textContent ?? null;

describe("Word Lists", () => {
  afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

  it("a Parent ticks Words into a list and makes it active; the Child Device shows the banner and plays only those Words", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Test Nov 5", ["Dog", "Cat", "Sun"]);
    expect(within(listRow("Test Nov 5")).getByText(/3 מילים/)).toBeTruthy();
    await makeActive("Test Nov 5");
    await within(listRow("Test Nov 5")).findByText("פעילה");

    await childDevice(kv, childCode, "/");
    expect(await screen.findByText("📝 Practising: Test Nov 5 (3 words)")).toBeTruthy();

    reopenApp(kv, "/vocabulary");
    expect(banner()).toBe("📝 Practising: Test Nov 5 (3 words)");
    for (const word of ["Dog", "Cat", "Sun"]) expect(screen.getByText(word)).toBeTruthy();
    expect(screen.queryByText("Fish")).toBeNull();

    reopenApp(kv, "/match");
    expect(banner()).not.toBeNull();
    expect(screen.getAllByText(/^(Dog|Cat|Sun)$/)).toHaveLength(3);
    expect(screen.queryByText("Fish")).toBeNull();

    reopenApp(kv, "/spelling");
    expect(banner()).not.toBeNull();
    expect(screen.getByText(/^(כלב|חתול|שמש)$/)).toBeTruthy();
  });

  it("a Parent types a list mixing known and new Words; new Words need Hebrew, then play on the Child Device", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Typed" } });
    fireEvent.change(screen.getByLabelText("הקלידו מילים, אחת בכל שורה"), { target: { value: "dog\n Rocket \n\nrocket\nPencil case" } });
    fireEvent.click(screen.getByRole("button", { name: "הוספה לרשימה" }));

    expect((screen.getByRole("checkbox", { name: "Dog" }) as HTMLInputElement).checked).toBe(true);
    expect(within(screen.getByRole("group", { name: "Rocket" })).getByText("חדשה · לבדוק")).toBeTruthy();
    expect(screen.getAllByRole("group", { name: /rocket/i })).toHaveLength(1);
    const save = screen.getByRole("button", { name: "שמירת הרשימה" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("עברית ל-Rocket"), { target: { value: "חללית" } });
    fireEvent.change(screen.getByLabelText("אימוג׳י ל-Rocket"), { target: { value: "🚀" } });
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("עברית ל-Pencil case"), { target: { value: "קלמר" } });
    fireEvent.click(save);
    expect(within(await within(listsSection()).findByRole("group", { name: "Typed" })).getByText("3 מילים")).toBeTruthy();
    await makeActive("Typed");
    await within(listRow("Typed")).findByText("פעילה");

    await childDevice(kv, childCode, "/vocabulary");
    for (const word of ["Dog", "Rocket", "Pencil case"]) expect(await screen.findByText(word)).toBeTruthy();
    expect(screen.queryByText("Fish")).toBeNull();
  });

  it("filters the review screen by category", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    fireEvent.change(screen.getByLabelText("קטגוריה"), { target: { value: "Animals" } });
    expect(screen.getByRole("checkbox", { name: "Dog" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Sun" })).toBeNull();
  });

  it("refuses to make a list with 1 Word active", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await createList("Tiny", ["Dog"]);
    await makeActive("Tiny");

    expect((await within(listsSection()).findByRole("alert")).textContent).toContain("לפחות 2");
    expect(within(listRow("All Words")).getByText("פעילה")).toBeTruthy();
  });

  it("edits a list: rename and change its Words", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await createList("Draft", ["Dog", "Cat"]);
    fireEvent.click(within(listRow("Draft")).getByRole("button", { name: "עריכה" }));
    expect((screen.getByRole("checkbox", { name: "Dog" }) as HTMLInputElement).checked).toBe(true);
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Final" } });
    fireEvent.change(screen.getByLabelText("חיפוש"), { target: { value: "Sun" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Sun" }));
    fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));

    const final = await within(listsSection()).findByRole("group", { name: "Final" });
    expect(within(final).getByText("3 מילים")).toBeTruthy();
    expect(within(listsSection()).queryByRole("group", { name: "Draft" })).toBeNull();
  });

  it("deleting the Active List returns the Family to All Words", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Test", ["Dog", "Cat"]);
    await makeActive("Test");
    await within(listRow("Test")).findByText("פעילה");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(within(listRow("Test")).getByRole("button", { name: "מחיקה" }));

    await within(listRow("All Words")).findByText("פעילה");
    expect(within(listsSection()).queryByRole("group", { name: "Test" })).toBeNull();
    await childDevice(kv, childCode, "/vocabulary");
    expect(banner()).toBeNull();
    expect(screen.getByText("Fish")).toBeTruthy();
  });

  it("All Words can't be deleted or edited", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    expect(within(listRow("All Words")).queryByRole("button", { name: "מחיקה" })).toBeNull();
    expect(within(listRow("All Words")).queryByRole("button", { name: "עריכה" })).toBeNull();
  });

  it("a Child Device can't change Word Lists, and a Guest Device is told how to get them", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await childDevice(kv, childCode, "/settings");
    expect(screen.queryByRole("region", { name: "Word Lists" })).toBeNull();

    openDevice(kv);
    expect(within(listsSection()).getByText(/צרו משפחה או הצטרפו/)).toBeTruthy();
    expect(within(listsSection()).queryByRole("button", { name: /רשימה חדשה/ })).toBeNull();
  });
});
