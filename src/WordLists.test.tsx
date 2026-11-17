import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { activeListName, createFamily, createList, joinedDevice as childDevice, listRow, listsSection, lockActiveList, makeActive, openDevice, pickList, reopenApp } from "./test/familyApp";
import { readPhotos } from "./lib/ocr";
import type { OcrWord } from "./lib/photoRows";
import worksheet from "../test-fixtures/worksheet-classroom-objects.ocr.json";

// The real OCR engine is a phone check; here a photo reads as the recorded worksheet output.
vi.mock("./lib/ocr", () => ({ readPhotos: vi.fn() }));

/** A Parent Device that created a Family; returns the Play Code for the Child's phone. */
const parentDevice = async (kv: KV) => (await createFamily(kv)).childCode;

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
  fireEvent.click(screen.getByRole("button", { name: `עריכת המילה ${english}` }));
  fireEvent.change(screen.getByPlaceholderText("באנגלית"), { target: { value: newEnglish } });
  fireEvent.click(screen.getByRole("button", { name: /שמירה/ }));
  await waitFor(() => expect(screen.queryByPlaceholderText("באנגלית")).toBeNull());
}

const banner = () => screen.queryByRole("status", { name: "רשימה פעילה" })?.textContent ?? null;

describe("Word Lists", () => {
  afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

  it("a list being made survives the phone reloading the page, e.g. after switching apps, until it's saved or cancelled", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Test Nov 5" } });
    fireEvent.change(screen.getByLabelText("הקלידו מילים, אחת בכל שורה"), { target: { value: "dog\npencil case" } });
    fireEvent.click(screen.getByRole("button", { name: "הוספה לרשימה" }));
    fireEvent.change(screen.getByLabelText("עברית ל-Pencil case"), { target: { value: "קלמר" } });

    reopenApp(kv, "/settings");
    expect(screen.getByLabelText<HTMLInputElement>("שם הרשימה").value).toBe("Test Nov 5");
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Dog" }).checked).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("עברית ל-Pencil case").value).toBe("קלמר");

    // Rows added after the reload are distinct from the restored ones.
    fireEvent.change(screen.getByLabelText("הקלידו מילים, אחת בכל שורה"), { target: { value: "blackboard" } });
    fireEvent.click(screen.getByRole("button", { name: "הוספה לרשימה" }));
    fireEvent.change(screen.getByLabelText("עברית ל-Blackboard"), { target: { value: "לוח" } });
    expect(screen.getByLabelText<HTMLInputElement>("עברית ל-Pencil case").value).toBe("קלמר");
    fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
    expect(within(await within(listsSection()).findByRole("group", { name: "Test Nov 5" })).getByText(/3 מילים/)).toBeTruthy();

    reopenApp(kv, "/settings");
    expect(screen.queryByLabelText("שם הרשימה")).toBeNull();
  });

  it("Words added to a list and saved are there when the list is edited again", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await createList("Test Nov 5", ["Dog", "Cat"]);

    const addAndSave = async (word: string, count: number) => {
      fireEvent.click(within(listRow("Test Nov 5")).getByRole("button", { name: "עריכה" }));
      fireEvent.change(screen.getByLabelText("הקלידו מילים, אחת בכל שורה"), { target: { value: word } });
      fireEvent.click(screen.getByRole("button", { name: "הוספה לרשימה" }));
      fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
      expect(within(await within(listsSection()).findByRole("group", { name: "Test Nov 5" })).getByText(new RegExp(`${count} מילים`))).toBeTruthy();
    };
    await addAndSave("Sun", 3);

    // The page reloads mid-edit (the phone switched apps), then the edit is saved and the list opened again.
    fireEvent.click(within(listRow("Test Nov 5")).getByRole("button", { name: "עריכה" }));
    reopenApp(kv, "/settings");
    fireEvent.change(screen.getByLabelText("הקלידו מילים, אחת בכל שורה"), { target: { value: "Moon" } });
    fireEvent.click(screen.getByRole("button", { name: "הוספה לרשימה" }));
    fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
    expect(within(await within(listsSection()).findByRole("group", { name: "Test Nov 5" })).getByText(/4 מילים/)).toBeTruthy();

    fireEvent.click(within(listRow("Test Nov 5")).getByRole("button", { name: "עריכה" }));
    for (const word of ["Dog", "Cat", "Sun", "Moon"]) expect(screen.getByRole<HTMLInputElement>("checkbox", { name: word }).checked).toBe(true);
  });

  it("cancelling a list being made throws its draft away", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Scrap" } });
    fireEvent.click(screen.getByRole("button", { name: "ביטול" }));

    reopenApp(kv, "/settings");
    expect(screen.queryByLabelText("שם הרשימה")).toBeNull();
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    expect(screen.getByLabelText<HTMLInputElement>("שם הרשימה").value).toBe("");
  });

  it("a Parent ticks Words into a list and makes it active; the Play Device shows the banner and plays only those Words", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Test Nov 5", ["Dog", "Cat", "Sun"]);
    expect(within(listRow("Test Nov 5")).getByText(/3 מילים/)).toBeTruthy();
    await makeActive("Test Nov 5");

    await childDevice(kv, childCode, "/english");
    await waitFor(() => expect(banner()).toBe("📝 מתרגלים: Test Nov 5 (3 מילים)"));

    reopenApp(kv, "/vocabulary");
    expect(banner()).toBe("📝 מתרגלים: Test Nov 5 (3 מילים)");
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

  it("a Parent types a list mixing known and new Words; new Words need Hebrew, then play on the Play Device", async () => {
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

    await childDevice(kv, childCode, "/vocabulary");
    for (const word of ["Dog", "Rocket", "Pencil case"]) expect(await screen.findByText(word)).toBeTruthy();
    expect(screen.queryByText("Fish")).toBeNull();
  });

  it("renaming a Word that's in two lists updates both, and the Play Device plays the new name", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Monday", ["Dog", "Cat"]);
    await createList("Tuesday", ["Dog", "Sun"]);
    await makeActive("Monday");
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
    fireEvent.click(screen.getByRole("button", { name: "מחיקת המילה Rocket" }));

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
    const sharpenerHebrew = { text: "מחדד", confidence: 95, bbox: { x0: 400, y0: 200, x1: 500, y1: 250 } };
    vi.mocked(readPhotos).mockResolvedValueOnce([worksheet as OcrWord[]]).mockResolvedValueOnce([[box, sad, sadHebrew, sharpenerHebrew]]);
    const photo = new File(["jpeg"], "page.jpg", { type: "image/jpeg" });
    const kv = memoryKV();
    await parentDevice(kv);
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Classroom" } });

    fireEvent.change(screen.getByLabelText("📷 צילום"), { target: { files: [photo] } });
    expect((await screen.findByLabelText<HTMLInputElement>("עברית ל-Pencil case")).value).toBe("קלמר");
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Ball" }).checked).toBe(true);
    expect(screen.getByRole<HTMLInputElement>("checkbox", { name: "Good luck" }).checked).toBe(false);

    fireEvent.change(screen.getByLabelText("🖼️ מהגלריה"), { target: { files: [photo] } });
    expect((await screen.findByLabelText<HTMLInputElement>("עברית ל-Sad")).value).toBe("עצוב");
    expect(screen.getAllByRole("checkbox", { name: "Box" })).toHaveLength(1);

    // Hebrew read with no English beside it is a row to fix: its English is needed before saving, or it's unticked.
    const save = screen.getByRole<HTMLButtonElement>("button", { name: "שמירת הרשימה" });
    fireEvent.click(screen.getByRole("checkbox", { name: "נס" }));
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("אנגלית ל-מחדד"), { target: { value: "sharpener" } });
    expect(save.disabled).toBe(false);

    fireEvent.click(save);
    const saved = await within(listsSection()).findByRole("group", { name: "Classroom" }, { timeout: 3000 });
    expect(within(saved).getByText("11 מילים")).toBeTruthy();
  });

  it("every review row can be edited before saving, and a changed English is matched against the Word Bank again", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Fixed" } });
    fireEvent.change(screen.getByLabelText("הקלידו מילים, אחת בכל שורה"), { target: { value: "Dgo" } });
    fireEvent.click(screen.getByRole("button", { name: "הוספה לרשימה" }));

    // A typo fixed: the row is now the Word Bank's Dog, ✓ with its Hebrew.
    fireEvent.change(screen.getByLabelText("אנגלית ל-Dgo"), { target: { value: "dog" } });
    const dog = screen.getByRole("group", { name: "dog" });
    expect(within(dog).getByText("✓")).toBeTruthy();
    expect(within(dog).getByLabelText<HTMLInputElement>("עברית ל-dog").value).toBe("כלב");

    // A ✓ row renamed to an English the Word Bank lacks becomes a new Word to check, keeping its Hebrew.
    fireEvent.change(screen.getByLabelText("חיפוש"), { target: { value: "Cat" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Cat" }));
    fireEvent.click(screen.getByRole("button", { name: "עריכת Cat" }));
    fireEvent.change(screen.getByLabelText("אנגלית ל-Cat"), { target: { value: "Kitty" } });
    expect(within(screen.getByRole("group", { name: "Kitty" })).getByText("חדשה · לבדוק")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("עברית ל-Kitty").value).toBe("חתול");

    // A ✓ row's Hebrew fixed here is fixed in the Word Bank.
    fireEvent.change(screen.getByLabelText("חיפוש"), { target: { value: "Sun" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Sun" }));
    fireEvent.click(screen.getByRole("button", { name: "עריכת Sun" }));
    fireEvent.change(screen.getByLabelText("עברית ל-Sun"), { target: { value: "שמשון" } });

    fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
    expect(within(await within(listsSection()).findByRole("group", { name: "Fixed" })).getByText("3 מילים")).toBeTruthy();
    expect(within(screen.getByRole("group", { name: "Kitty" })).getByText("חתול")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Cat" })).toBeTruthy();
    expect(within(screen.getByRole("group", { name: "Sun" })).getByText("שמשון")).toBeTruthy();
  });

  it("refuses to delete a Word that would leave the Active List with 1 Word, and keeps the Word", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await typeList("Monday", ["Rocket", "Dog"], { Rocket: "חללית" });
    await makeActive("Monday");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "מחיקת המילה Rocket" }));

    expect((await screen.findByRole("alert")).textContent).toContain("לפחות 2");
    expect(screen.getByRole("group", { name: "Rocket" })).toBeTruthy();
    expect(within(listRow("Monday")).getByText("2 מילים")).toBeTruthy();
  });

  it("keeps a Parent-added Word when the delete warning is declined", async () => {
    const kv = memoryKV();
    await parentDevice(kv);
    await typeList("Monday", ["Rocket", "Dog"], { Rocket: "חללית" });
    vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "מחיקת המילה Rocket" }));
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

  it("the Child picks another Word List on Home, which every Word Game then plays, even after a reload", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Test", ["Dog", "Cat"]);
    await createList("Space", ["Sun", "Moon"]);
    await createList("Tiny", ["Fish"]);
    await makeActive("Test");

    await childDevice(kv, childCode, "/english");
    const picker = await screen.findByRole("group", { name: "בחירת רשימה" });
    // A list too small to play isn't offered.
    expect(within(picker).getAllByRole("button").map((b) => b.textContent)).toEqual(["🌍 כל המילים", "Test", "Space"]);
    expect(within(picker).getByRole("button", { name: "Test" }).getAttribute("aria-pressed")).toBe("true");
    await pickList("Space");
    expect(banner()).toBe("📝 מתרגלים: Space (2 מילים)");

    reopenApp(kv, "/vocabulary");
    expect(banner()).toBe("📝 מתרגלים: Space (2 מילים)");
    expect(screen.getByText("Sun")).toBeTruthy();
    expect(screen.queryByText("Dog")).toBeNull();

    reopenApp(kv, "/english");
    await pickList("🌍 כל המילים");
    expect(banner()).toBeNull();
  });

  it("a Parent locks the Active List, so the Play Device plays it with no choice", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Test", ["Dog", "Cat"]);
    await createList("Space", ["Sun", "Moon"]);
    await makeActive("Test");
    await lockActiveList();

    await childDevice(kv, childCode, "/english");
    await waitFor(() => expect(banner()).toBe("📝 מתרגלים: Test (2 מילים) 🔒"));
    expect(screen.queryByRole("group", { name: "בחירת רשימה" })).toBeNull();
  });

  it("a locked All Words still tells the Child what they're playing", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Test", ["Dog", "Cat"]);
    await lockActiveList();

    await childDevice(kv, childCode, "/english");
    await waitFor(() => expect(banner()).toMatch(/^📝 מתרגלים: כל המילים \(\d+ מילים\) 🔒$/));
    expect(screen.queryByRole("group", { name: "בחירת רשימה" })).toBeNull();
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

  it("refuses a second list with the same name, whatever its case and spaces", async () => {
    await parentDevice(memoryKV());
    await createList("Test 5", ["Dog", "Cat"]);
    fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: " test 5 " } });
    fireEvent.change(screen.getByLabelText("חיפוש"), { target: { value: "Sun" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Sun" }));
    expect(screen.getByRole("alert").textContent).toBe("כבר יש רשימה בשם הזה. בחרו שם אחר.");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "שמירת הרשימה" }).disabled).toBe(true);
  });

  it("saving a list another Parent Device deleted says so and drops it from this device", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    await createList("Old", ["Dog", "Cat"]);
    const api = callApi(kv);
    const { lists } = (await (await api("GET", "/api/family", { code: parentCode })).json()) as { lists: { id: string }[] };
    expect((await api("DELETE", `/api/family/lists/${lists[0].id}`, { code: parentCode })).status).toBe(200);

    fireEvent.click(within(listRow("Old")).getByRole("button", { name: "עריכה" }));
    fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: "Newer" } });
    fireEvent.click(screen.getByRole("button", { name: "שמירת הרשימה" }));
    expect((await screen.findByRole("alert")).textContent).toBe("לא נמצא, אולי זה נמחק בינתיים");
    const activeListOptions = () => [...screen.getAllByRole("combobox", { name: "רשימה פעילה" })[0].querySelectorAll("option")].map((o) => o.textContent);
    await waitFor(() => expect(activeListOptions()).not.toContain("Old"));
    fireEvent.click(screen.getByRole("button", { name: "ביטול" }));
    expect(within(listsSection()).queryByRole("group", { name: "Old" })).toBeNull();
  });

  it("deleting the Active List returns the Family to All Words", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await createList("Test", ["Dog", "Cat"]);
    await makeActive("Test");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(within(listRow("Test")).getByRole("button", { name: "מחיקה" }));

    await waitFor(() => expect(activeListName()).toBe("🌍 כל המילים"));
    expect(within(listsSection()).queryByRole("group", { name: "Test" })).toBeNull();
    await childDevice(kv, childCode, "/vocabulary");
    expect(banner()).toBeNull();
    expect(screen.getByText("Fish")).toBeTruthy();
  });

  it("a Play Device can't change Word Lists, and a Guest Device is told how to get them", async () => {
    const kv = memoryKV();
    const childCode = await parentDevice(kv);
    await childDevice(kv, childCode, "/settings");
    expect(screen.queryByRole("region", { name: "רשימות מילים" })).toBeNull();

    openDevice(kv);
    expect(within(listsSection()).getByText(/צרו משפחה או הצטרפו/)).toBeTruthy();
    expect(within(listsSection()).queryByRole("button", { name: /רשימה חדשה/ })).toBeNull();
  });
});
