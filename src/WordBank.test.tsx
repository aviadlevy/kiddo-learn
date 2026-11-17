import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import App from "./App";
import { VocabWord, getCategoryLabel, vocabularyWords } from "./data/learningData";
import type { FamilyTransport } from "./family/transport";
import type { WordBankDelta } from "./family/wordBank";
import { ENGLISH_ONLY } from "./lib/reviewRows";

// jsdom has no scrollIntoView; Settings calls it on a timer that can outlive a test.
Element.prototype.scrollIntoView = () => {};

function memoryTransport(initial: WordBankDelta = { added: [], edits: {} }) {
  let saved = initial;
  const transport: FamilyTransport = {
    loadMembership: () => null,
    saveMembership: () => {},
    clearMembership: () => {},
    createFamily: () => Promise.reject(new Error("no server in these tests")),
    readFamily: () => Promise.reject(new Error("no server in these tests")),
    addChild: () => Promise.reject(new Error("no server in these tests")),
    updateChild: () => Promise.reject(new Error("no server in these tests")),
    removeChild: () => Promise.reject(new Error("no server in these tests")),
    resetCodes: () => Promise.reject(new Error("no server in these tests")),
    saveWordList: () => Promise.reject(new Error("no server in these tests")),
    deleteWordList: () => Promise.reject(new Error("no server in these tests")),
    setActiveList: () => Promise.reject(new Error("no server in these tests")),
    writeWord: () => Promise.reject(new Error("no server in these tests")),
    moveProgress: () => Promise.reject(new Error("no server in these tests")),
    saveProgress: () => Promise.reject(new Error("no server in these tests")),
    saveMockTestResult: () => Promise.reject(new Error("no server in these tests")),
    saveActivity: () => Promise.reject(new Error("no server in these tests")),
    loadGuestProgress: () => ({}),
    saveGuestProgress: () => {},
    loadProgressQueue: () => [],
    saveProgressQueue: () => {},
    loadWordBank: () => saved,
    saveWordBank: (delta) => { saved = delta; },
  };
  return { transport, saved: () => saved };
}

function renderApp(route: string, transport: FamilyTransport) {
  window.history.pushState({}, "", route);
  return render(<App transport={transport} />);
}

const dog = vocabularyWords.find((w) => w.english === "Dog")!;

/** Word Bank commands are async; the click waits for them to settle. */
const clickAndSettle = (button: HTMLElement) => act(async () => { fireEvent.click(button); });

async function editWord(english: string, changes: { english?: string; hebrew?: string; emoji?: string }) {
  fireEvent.click(screen.getByRole("button", { name: `עריכת המילה ${english}` }));
  if (changes.english !== undefined) fireEvent.change(screen.getByPlaceholderText("באנגלית"), { target: { value: changes.english } });
  if (changes.hebrew !== undefined) fireEvent.change(screen.getByPlaceholderText("עברית"), { target: { value: changes.hebrew } });
  if (changes.emoji !== undefined) fireEvent.change(screen.getByLabelText("אימוג׳י"), { target: { value: changes.emoji } });
  await clickAndSettle(screen.getByRole("button", { name: /שמירה/ }));
}

/** The Settings row showing a Word, found by its English. */
const row = (english: string) => screen.getByRole("group", { name: english });
const hasRow = (english: string) => screen.queryByRole("group", { name: english }) !== null;

const rocket = { english: "Rocket", hebrew: "חללית", emoji: "🚀", category: "Custom" };

describe("Word Games play All Words", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("plays Words from the injected Family store", () => {
    const { transport } = memoryTransport({ added: [rocket], edits: {} });
    renderApp("/vocabulary", transport);
    expect(screen.getByText("Rocket")).toBeTruthy();
  });

  it("Vocabulary shows the Hebrew as the Clue for a Word with no emoji", () => {
    renderApp("/vocabulary", memoryTransport({ added: [{ ...rocket, emoji: "" }], edits: {} }).transport);
    const card = screen.getByText("Rocket").closest("button")!;
    expect(within(card).getByRole("img", { name: "רמז" }).textContent).toBe("חללית");
  });

  it("plays every Word at expert Difficulty", () => {
    localStorage.setItem("difficulty-level", "expert");
    renderApp("/vocabulary", memoryTransport().transport);
    expect(vocabularyWords.filter((w) => screen.queryAllByText(w.english, { exact: true }).length === 0)).toEqual([]);
  });
});

describe("Spelling a Parent-added Word", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  /** Opens Spelling on the Custom category, where `word` is the only Word. */
  async function spell(word: VocabWord) {
    localStorage.setItem("ui-category-open", "true");
    renderApp("/spelling", memoryTransport({ added: [word], edits: {} }).transport);
    fireEvent.click(screen.getByRole("button", { name: getCategoryLabel("Custom") }));
    // Restart picks from the chosen category; the category button alone still deals from the previous one.
    await act(() => new Promise((r) => setTimeout(r, 0)));
    fireEvent.click(screen.getByRole("button", { name: /התחל מחדש/ }));
    await waitFor(() => expect(screen.getByRole("img", { name: "רמז" }).textContent).toBe(word.emoji || word.hebrew));
  }

  const letterTiles = () => within(screen.getByRole("group", { name: "אותיות" })).getAllByRole("button");

  it("shows a phrase's space as a fixed gap, and only letters are placed", async () => {
    await spell({ english: "pencil case", hebrew: "קלמר", emoji: "✏️", category: "Custom" });
    expect(letterTiles()).toHaveLength(10);
    expect(within(screen.getByRole("group", { name: "תשובה" })).getAllByRole("button")).toHaveLength(10);

    for (const letter of "PENCILCASE") {
      fireEvent.click(letterTiles().find((b) => b.textContent === letter && !(b as HTMLButtonElement).disabled)!);
    }
    expect(await screen.findByText("מצוין!")).toBeTruthy();
  });

  it("uses the Hebrew as the Clue for a Word with no emoji", async () => {
    await spell({ english: "Rocket", hebrew: "חללית", emoji: "", category: "Custom" });
    expect(screen.getAllByText("חללית")).toHaveLength(1);
  });
});

describe("Word Bank editing in Settings", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("adds a Word that the Word Games then play", async () => {
    const server = memoryTransport();
    renderApp("/settings", server.transport);
    fireEvent.click(screen.getByText("הוסיפו מילה חדשה"));
    fireEvent.change(screen.getByPlaceholderText("למשל: Flower"), { target: { value: "Rocket" } });
    fireEvent.change(screen.getByPlaceholderText("לדוגמה: פרח"), { target: { value: "חללית" } });
    await clickAndSettle(screen.getByRole("button", { name: /הוסף$/ }));

    expect(screen.getByText("Rocket")).toBeTruthy();
    expect(server.saved().added.map((w) => w.english)).toEqual(["Rocket"]);
  });

  it("has no on/off switch per Word", () => {
    renderApp("/settings", memoryTransport().transport);
    expect(screen.queryByText("Select All")).toBeNull();
    expect(screen.queryByText("Clear All")).toBeNull();
    expect(within(row("Dog")).getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.title))
      .toEqual(["השמע מילה", "עריכת המילה Dog"]);
  });

  it("edits the Hebrew and emoji of a built-in Word", async () => {
    const server = memoryTransport();
    renderApp("/settings", server.transport);
    await editWord("Dog", { hebrew: "כלבלב", emoji: "🐶" });

    expect(within(row("Dog")).getByText("כלבלב")).toBeTruthy();
    expect(within(row("Dog")).getByText("🐶")).toBeTruthy();
    expect(server.saved().edits.Dog).toMatchObject({ english: "Dog", hebrew: "כלבלב", emoji: "🐶" });
  });

  it("renaming a Word keeps its state, across reloads", async () => {
    const server = memoryTransport();
    renderApp("/settings", server.transport);
    await editWord("Dog", { english: "Puppy" });
    await editWord("Puppy", { english: "Doggy" });
    cleanup();

    renderApp("/settings", server.transport);
    expect(hasRow("Dog")).toBe(false);
    expect(hasRow("Puppy")).toBe(false);
    expect(within(row("Doggy")).getByText(dog.hebrew)).toBeTruthy();
    // Still built-in: no delete option.
    expect(within(row("Doggy")).queryByRole("button", { name: "מחיקת המילה Doggy" })).toBeNull();
    expect(screen.getByText(String(vocabularyWords.length))).toBeTruthy();
  });

  it("renaming a Parent-added Word onto a built-in Word, ignoring case, merges into the built-in Word", async () => {
    const server = memoryTransport({ added: [rocket], edits: {} });
    renderApp("/settings", server.transport);
    await editWord("Rocket", { english: "dog" });

    expect(hasRow("Rocket")).toBe(false);
    expect(within(row("Dog")).getByText(dog.hebrew)).toBeTruthy();
    expect(within(row("Dog")).getByText(dog.emoji)).toBeTruthy();
    expect(screen.getByText(String(vocabularyWords.length))).toBeTruthy();
    expect(server.saved().added).toEqual([]);
  });

  it("renaming a built-in Word onto a Parent-added Word keeps the built-in Word", async () => {
    const server = memoryTransport({ added: [rocket], edits: {} });
    renderApp("/settings", server.transport);
    await editWord("Dog", { english: "rocket" });

    expect(hasRow("Dog")).toBe(false);
    expect(within(row("rocket")).getByText(dog.hebrew)).toBeTruthy();
    expect(within(row("rocket")).queryByRole("button", { name: "מחיקת המילה rocket" })).toBeNull();
    expect(screen.getByText(String(vocabularyWords.length))).toBeTruthy();
  });

  it("renaming a Parent-added Word onto another merges them into the existing one", async () => {
    const comet = { english: "Comet", hebrew: "שביט", emoji: "☄️", category: "Custom" };
    renderApp("/settings", memoryTransport({ added: [rocket, comet], edits: {} }).transport);
    await editWord("Rocket", { english: "COMET" });

    expect(hasRow("Rocket")).toBe(false);
    expect(within(row("Comet")).getByText("שביט")).toBeTruthy();
    expect(screen.getByText(String(vocabularyWords.length + 1))).toBeTruthy();
  });

  it("says inline, before saving, that a Word's English must be English letters", async () => {
    const server = memoryTransport();
    renderApp("/settings", server.transport);
    fireEvent.click(screen.getByText("הוסיפו מילה חדשה"));
    fireEvent.change(screen.getByPlaceholderText("למשל: Flower"), { target: { value: "כלב" } });
    fireEvent.change(screen.getByPlaceholderText("לדוגמה: פרח"), { target: { value: "כלב" } });
    expect(screen.getByText(ENGLISH_ONLY)).toBeTruthy();
    expect((screen.getByRole("button", { name: /הוסף$/ }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: `עריכת המילה ${dog.english}` }));
    fireEvent.change(screen.getByPlaceholderText("באנגלית"), { target: { value: "🐶" } });
    expect(screen.getAllByText(ENGLISH_ONLY)).toHaveLength(2);
    expect((screen.getByRole("button", { name: /שמירה/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(server.saved()).toEqual({ added: [], edits: {} });
  });

  it("refuses to add a Word that is already in the Word Bank", async () => {
    const server = memoryTransport();
    renderApp("/settings", server.transport);
    fireEvent.click(screen.getByText("הוסיפו מילה חדשה"));
    fireEvent.change(screen.getByPlaceholderText("למשל: Flower"), { target: { value: "dog" } });
    fireEvent.change(screen.getByPlaceholderText("לדוגמה: פרח"), { target: { value: "כלבלב" } });
    await clickAndSettle(screen.getByRole("button", { name: /הוסף$/ }));

    expect(screen.getByRole("alert").textContent).toContain("dog");
    expect(within(row("Dog")).getByText(dog.hebrew)).toBeTruthy();
    expect(server.saved()).toEqual({ added: [], edits: {} });
  });

  it("refuses to merge two built-in Words", async () => {
    renderApp("/settings", memoryTransport().transport);
    await editWord("Dog", { english: "cat" });

    expect(screen.getByRole("alert").textContent).toContain("Cat");
    expect(row("Cat")).toBeTruthy();
  });

  it("deletes a Parent-added Word", async () => {
    const server = memoryTransport({ added: [rocket], edits: {} });
    renderApp("/settings", server.transport);
    await clickAndSettle(screen.getByRole("button", { name: "מחיקת המילה Rocket" }));

    expect(screen.queryByText("Rocket")).toBeNull();
    expect(server.saved().added).toEqual([]);
  });

  it("offers no delete option for a built-in Word", () => {
    renderApp("/settings", memoryTransport().transport);
    expect(screen.queryByRole("button", { name: "מחיקת המילה Dog" })).toBeNull();
  });
});

describe("a Guest Device", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("still loads Parent-added Words and edits saved before the Family store", () => {
    localStorage.setItem("vocab-custom", JSON.stringify([rocket]));
    localStorage.setItem("vocab-edits", JSON.stringify({ Dog: { ...dog, english: "Puppy" } }));
    window.history.pushState({}, "", "/settings");
    render(<App />);

    expect(row("Rocket")).toBeTruthy();
    expect(within(row("Puppy")).getByText(dog.hebrew)).toBeTruthy();
  });

  it("keeps the valid saved Words when one is malformed", () => {
    localStorage.setItem("vocab-custom", JSON.stringify([null, { english: 7 }, rocket]));
    window.history.pushState({}, "", "/settings");
    render(<App />);
    expect(row("Rocket")).toBeTruthy();
  });

  it("survives corrupted storage", () => {
    localStorage.setItem("vocab-custom", "{not json");
    window.history.pushState({}, "", "/vocabulary");
    render(<App />);
    expect(screen.getByText("Dog")).toBeTruthy();
  });
});
