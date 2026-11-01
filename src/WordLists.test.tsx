import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent, within, waitFor } from "@testing-library/react";
import App from "./App";
import { createDeviceTransport } from "./family/transport";
import { fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { readPhotos } from "./lib/ocr";
import type { OcrWord } from "./lib/photoRows";
import worksheet from "../test-fixtures/worksheet-classroom-objects.ocr.json";

// The real OCR engine is a phone check; here a photo reads as the recorded worksheet output.
vi.mock("./lib/ocr", () => ({ readPhotos: vi.fn() }));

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

/** Creates a Word List on the Parent Device by typing its Words, giving each new Word its Hebrew. */
async function typeList(name: string, words: string[], hebrew: Record<string, string>) {
  fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
  fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("הקלידו מילים, אחת בכל שורה"), { target: { value: words.join("\n") } });
  fireEvent.click(screen.getByRole("button", { name: "הוספה לרשימה" }));
  for (const [english, value] of Object.entries(hebrew)) fireEvent.change(screen.getByLabelText(`עברית ל-${english}`), { target: { value } });
  fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
  await within(listsSection()).findByRole("group", { name });
}

/** Renames a Word in the Settings Word Bank editor. */
async function editBankWord(english: string, newEnglish: string) {
  fireEvent.click(screen.getByRole("button", { name: `Edit ${english}` }));
  fireEvent.change(screen.getByPlaceholderText("English"), { target: { value: newEnglish } });
  fireEvent.click(screen.getByRole("button", { name: /שמירה/ }));
  await waitFor(() => expect(screen.queryByPlaceholderText("English")).toBeNull());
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

  it("renaming a Word that's in two lists updates both, and the Child Device plays the new name", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Monday", ["Dog", "Cat"]);
    await createList("Tuesday", ["Dog", "Sun"]);
    await makeActive("Monday");
    await within(listRow("Monday")).findByText("פעילה");
    await editBankWord("Dog", "Puppy");

    for (const name of ["Monday", "Tuesday"]) {
      fireEvent.click(within(listRow(name)).getByRole("button", { name: "עריכה" }));
      expect((screen.getByRole("checkbox", { name: "Puppy" }) as HTMLInputElement).checked).toBe(true);
      expect(screen.queryByText("חדשה · לבדוק")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "ביטול" }));
    }
    await childDevice(kv, childCode, "/vocabulary");
    expect(await screen.findByText("Puppy")).toBeTruthy();
    expect(screen.queryByText("Dog")).toBeNull();
  });

  it("renaming a Word onto one already in the same list merges them into one entry", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await typeList("Mixed", ["Dog", "Cat", "Doggy"], { Doggy: "כלבלב" });
    expect(within(listRow("Mixed")).getByText("3 מילים")).toBeTruthy();
    await editBankWord("Doggy", "dog");

    await waitFor(() => expect(within(listRow("Mixed")).getByText("2 מילים")).toBeTruthy());
    expect(screen.queryByRole("group", { name: "Doggy" })).toBeNull();
  });

  it("deleting a Parent-added Word warns which lists contain it, then removes it from them", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await typeList("Monday", ["Rocket", "Dog", "Cat"], { Rocket: "חללית" });
    await createList("Tuesday", ["Rocket", "Sun"]);
    await createList("Wednesday", ["Moon", "Sun"]);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete Rocket" }));

    expect(confirm).toHaveBeenCalledOnce();
    expect(confirm.mock.calls[0][0]).toContain('"Monday", "Tuesday"');
    expect(confirm.mock.calls[0][0]).not.toContain("Wednesday");
    await waitFor(() => expect(screen.queryByRole("group", { name: "Rocket" })).toBeNull());
    expect(within(listRow("Tuesday")).getByText("1 מילים")).toBeTruthy();
    expect(within(listRow("Monday")).getByText("2 מילים")).toBeTruthy();
  });

  it("photos of the worksheet fill one review: Words paired with their Hebrew, junk unticked, shared Words once", async () => {
    const box = { text: "box", confidence: 95, bbox: { x0: 0, y0: 0, x1: 100, y1: 50 } };
    const sad = { text: "sad", confidence: 95, bbox: { x0: 0, y0: 100, x1: 100, y1: 150 } };
    const sadHebrew = { text: "עצוב", confidence: 95, bbox: { x0: 400, y0: 100, x1: 500, y1: 150 } };
    vi.mocked(readPhotos).mockResolvedValueOnce([worksheet as OcrWord[]]).mockResolvedValueOnce([[box, sad, sadHebrew]]);
    const photo = new File(["jpeg"], "page.jpg", { type: "image/jpeg" });
    const kv = memoryKV();
    await parentDevice(kv);
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Classroom" } });

    fireEvent.change(screen.getByLabelText("📷 צילום"), { target: { files: [photo] } });
    expect((await screen.findByLabelText<HTMLInputElement>("עברית ל-pencil case")).value).toBe("קלמר");
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Ball" }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Good luck" }).checked).toBe(false);

    fireEvent.change(screen.getByLabelText("🖼️ מהגלריה"), { target: { files: [photo] } });
    expect((await screen.findByLabelText<HTMLInputElement>("עברית ל-sad")).value).toBe("עצוב");
    expect(screen.getAllByRole("checkbox", { name: "box" })).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
    const saved = await within(listsSection()).findByRole("group", { name: "Classroom" }, { timeout: 3000 });
    expect(within(saved).getByText("10 מילים")).toBeTruthy();
  });

  it("refuses to delete a Word that would leave the Active List with 1 Word, and keeps the Word", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await typeList("Monday", ["Rocket", "Dog"], { Rocket: "חללית" });
    await makeActive("Monday");
    await within(listRow("Monday")).findByText("פעילה");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete Rocket" }));

    expect((await screen.findByRole("alert")).textContent).toContain("לפחות 2");
    expect(screen.getByRole("group", { name: "Rocket" })).toBeTruthy();
    expect(within(listRow("Monday")).getByText("2 מילים")).toBeTruthy();
  });

  it("keeps a Parent-added Word when the delete warning is declined", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await typeList("Monday", ["Rocket", "Dog"], { Rocket: "חללית" });
    vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Delete Rocket" }));
    expect(screen.getByRole("group", { name: "Rocket" })).toBeTruthy();
    expect(within(listRow("Monday")).getByText("2 מילים")).toBeTruthy();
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
