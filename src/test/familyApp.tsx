import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import App from "@/App";
import { createDeviceTransport, type Level } from "@/family/transport";
import { callApi, fakeFetch } from "../../server/testServer";
import type { KV } from "../../server/family";
import { textOf } from "./textOf";

/** The Family as the server returns it to `code`'s read. */
export const readFamily = async <T,>(kv: KV, code: string) => (await (await callApi(kv)("GET", "/api/family", { code })).json()) as T;

/** The shown Math Exercise. */
export const mathExercise = () => screen.getByRole("math", { name: "תרגיל" });
/** The right answer to the shown add-and-subtract Exercise, worked out from what it shows. */
export function rightMathAnswer() {
  const [, a, op, b] = mathExercise().textContent!.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
  return op === "+" ? Number(a) + Number(b) : Number(a) - Number(b);
}
export const numberPad = () => screen.getByRole("group", { name: "לוח מספרים" });
/** Types `n` on the number pad and checks it. */
export function mathAnswer(n: number) {
  for (const digit of String(n)) fireEvent.click(within(numberPad()).getByRole("button", { name: digit }));
  fireEvent.click(within(numberPad()).getByRole("button", { name: "בדיקה" }));
}
/** Plays a whole round of 10 add-and-subtract Exercises, the first `missFirst` of them wrong at the first try. */
export function playMathRound(missFirst = 0) {
  for (let i = 0; i < 10; i++) {
    if (i < missFirst) mathAnswer(rightMathAnswer() + 1);
    mathAnswer(rightMathAnswer());
  }
  expect(screen.getByRole("status", { name: "סיכום סיבוב" })).toBeTruthy();
}

/** The fake server a phone talks to: its KV, or a `fetch` wrapped around it to watch the requests. */
export type Server = KV | typeof fetch;

const fetchOf = (server: Server) => (typeof server === "function" ? server : fakeFetch(server));

/**
 * Reopens the app on the same phone, keeping its device storage.
 * The day's tally is sent at once unless `activityEveryMs` holds it back, since a test switches phones without putting the app in the background.
 */
export function reopenApp(server: Server, route = "/", activityEveryMs = 0) {
  cleanup();
  window.history.pushState({}, "", route);
  return render(<App transport={createDeviceTransport(fetchOf(server))} activityEveryMs={activityEveryMs} />);
}

/** One phone: its own device storage, talking to the shared fake server. */
export function openDevice(server: Server, route = "/settings") {
  cleanup();
  localStorage.clear();
  return reopenApp(server, route);
}

const CODE = /^[0-9a-z]{4}(-[0-9a-z]{4}){6}$/;

/** The code a Parent Device shows as text under its QR. */
export const shownCode = (name: "קוד הורה" | "קוד משחק") =>
  within(screen.getByRole("figure", { name })).getByText(CODE).textContent!;

export const listsSection = () => screen.getByRole("region", { name: "רשימות מילים" });
export const listRow = (name: string) => within(listsSection()).getByRole("group", { name });
/** A Child's row under Children on a Parent Device's Settings. */
export const childRow = (nickname: string) => within(screen.getByRole("region", { name: "ילדים" })).getByRole("group", { name: nickname });
/** A Word List's row on the Progress page, for the Child it shows. */
export const progressListRow = (name: string) => within(screen.getByRole("region", { name: "כל רשימות המילים" })).getByRole("group", { name });

/** A Parent Device that created a Family for "Jane" in Grade `grade` (its letter), left on Settings; returns both codes. */
export async function createFamily(server: Server, nickname = "Jane", grade = "א׳") {
  openDevice(server);
  const form = screen.getByRole("form", { name: "יצירת משפחה" });
  fireEvent.change(within(form).getByLabelText("כינוי הילד/ה"), { target: { value: nickname } });
  fireEvent.click(within(within(form).getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: grade }));
  fireEvent.click(within(form).getByRole("button", { name: "צרו משפחה" }));
  await screen.findByRole("figure", { name: "קוד משחק" });
  return { parentCode: shownCode("קוד הורה"), childCode: shownCode("קוד משחק") };
}

/** A Family whose Active List is "Test" with `words`, ticked from the Word Bank; returns its codes. */
export async function familyWithList(server: Server, words: string[], testDate?: string) {
  const codes = await createFamily(server);
  await createActiveList(words, testDate);
  return codes;
}

/** A button of the Word List editor, found on the whole page by its text, which no other button has. Not by role: naming every Word Bank button took ~300ms a call. */
export const listEditorButton = (name: "שמירת הרשימה" | "הוספה לרשימה") => screen.getByText<HTMLButtonElement>(name, { selector: "button" });

/** On a Parent Device's Settings, creates a Word List by ticking `words` from the Word Bank, with an optional Test Date (YYYY-MM-DD). */
export async function createList(name: string, words: string[], testDate?: string) {
  fireEvent.click(within(listsSection()).getByRole("button", { name: /רשימה חדשה/ }));
  fireEvent.change(screen.getByLabelText("שם הרשימה"), { target: { value: name } });
  if (testDate) fireEvent.change(screen.getByLabelText(/תאריך מבחן/), { target: { value: testDate } });
  for (const word of words) {
    fireEvent.change(screen.getByLabelText("חיפוש"), { target: { value: word } });
    fireEvent.click(screen.getByRole("checkbox", { name: word }));
  }
  fireEvent.click(listEditorButton("שמירת הרשימה"));
  await within(listsSection()).findByRole("group", { name });
}

/** The first Child's row in a Parent Device's Settings, where their Active List and lock are set. */
const firstChildRow = () => within(screen.getByRole("region", { name: "ילדים" })).getAllByRole("group")[0];
const activeListSelect = () => within(firstChildRow()).getByRole<HTMLSelectElement>("combobox", { name: "רשימה פעילה" });
/** The first Child's Active List as their row shows it: a list's name, or "🌍 כל המילים". */
export const activeListName = () => activeListSelect().selectedOptions[0].textContent;

/** On a Parent Device's Settings, makes the Word List `name` the first Child's Active List and waits for it to take. */
export async function makeActive(name: string) {
  const option = within(activeListSelect()).getByRole<HTMLOptionElement>("option", { name });
  fireEvent.change(activeListSelect(), { target: { value: option.value } });
  await waitFor(() => expect(activeListName()).toBe(name));
}

/** On a Parent Device's Settings, creates the Word List "Test" with `words` from the Word Bank and makes it the Active List. */
export async function createActiveList(words: string[], testDate?: string) {
  await createList("Test", words, testDate);
  await makeActive("Test");
}

/** On a Play Device's Home, picks the Active List by its button's name. */
export async function pickList(name: string) {
  fireEvent.click(within(await screen.findByRole("group", { name: "בחירת רשימה" })).getByRole("button", { name }));
}

/** On a Parent Device's Settings, locks the first Child's Active List. */
export async function lockActiveList() {
  const lock = within(firstChildRow()).getByRole<HTMLInputElement>("checkbox", { name: /נעילת הרשימה הפעילה/ });
  fireEvent.click(lock);
  await waitFor(() => expect(lock.checked).toBe(true));
}

/** Opens a device joined with `code` to Jane's Family, on `route`. */
export async function joinedDevice(server: Server, code: string, route: string) {
  openDevice(server, `/join#${code}`);
  // Joined: the nav bar shows who's playing (the Parent, on a Parent Device), or a Play Device asks.
  await waitFor(() => expect(screen.queryByRole("button", { name: /^משחק\/ת עכשיו/ }) ?? screen.queryByRole("dialog", { name: "מי משחק/ת?" })).toBeTruthy());
  reopenApp(server, route);
}

/**
 * Ends `element`'s CSS animation, firing React's onAnimationEnd. jsdom has no AnimationEvent, so React listens
 * there for the prefixed "webkitAnimationEnd" and `fireEvent.animationEnd` reaches no handler.
 */
export const endAnimation = (element: Element) => fireEvent(element, new Event("webkitAnimationEnd", { bubbles: true }));

/** Runs `step` with fake timers, then lets `ms` pass, so a test needn't wait for the app's delays in real time. */
export function afterDelay(ms: number, step: () => void) {
  vi.useFakeTimers();
  try {
    step();
    act(() => { vi.advanceTimersByTime(ms); });
  } finally {
    vi.useRealTimers();
  }
}

/** Per fake server (a test's own KV), what every `countingFetch` to it has seen, so no count leaks from one test to the next. */
const counts = new WeakMap<KV, { savedMockTests: number; unanswered: number }>();
const countsOf = (kv: KV) => {
  if (!counts.has(kv)) counts.set(kv, { savedMockTests: 0, unanswered: 0 });
  return counts.get(kv)!;
};
/** Mock Test Results the fake server `kv` has saved, through any `countingFetch`. */
export const savedMockTestCount = (kv: KV) => countsOf(kv).savedMockTests;

/** The fake server, counting the Mock Test Results it saves and the requests it hasn't answered yet. */
export function countingFetch(kv: KV): typeof fetch {
  const fetchApi = fakeFetch(kv);
  const count = countsOf(kv);
  return async (input, init) => {
    count.unanswered++;
    try {
      const res = await fetchApi(input, init);
      if (String(input) === "/api/family/mock-test" && res.ok) count.savedMockTests++;
      return res;
    } finally {
      count.unanswered--;
    }
  };
}

/** Waits until a device talking to `kv` through `countingFetch` has nothing left on its way to the server, e.g. before switching phones. */
export const settled = (kv: KV) => waitFor(() => expect(countsOf(kv).unanswered).toBe(0));

/** The Hebrew of the Words Mock Tests in tests are taken on. */
const HEBREW: Record<string, string> = { Dog: "כלב", Cat: "חתול", Sun: "שמש" };
export const mockTestTile = () => screen.queryByRole("link", { name: /Mock Test/ });
/** A letter tile still waiting to be placed (the answer slots come first and can show the same letter). */
export const tile = (letter: string) => screen.getAllByRole("button", { name: letter }).filter((b) => !(b as HTMLButtonElement).disabled).pop()!;
/** The Word the Spelling board asks, found by its Hebrew: it knows only Dog, Cat and Sun (the Mock Test Word List in tests), so use it only where those are the Words. */
export const askedWord = () => Object.keys(HEBREW).find((english) => screen.queryByText(HEBREW[english]))!;

/**
 * On a Play Device's Home, runs a whole Mock Test on Words among Dog, Cat and Sun, spelling the Words in `misspell` backwards;
 * returns the Words in the order asked. Online, waits until the server `kv` saved the result (the device talks through `countingFetch`).
 */
export async function takeMockTest(kv: KV, misspell: string[] = [], { online = true } = {}) {
  fireEvent.click(mockTestTile()!);
  const saved = savedMockTestCount(kv);
  const asked: string[] = [];
  while (!screen.queryByRole("status", { name: "תוצאת מבחן תרגול" })) {
    const english = askedWord();
    asked.push(english);
    const letters = english.toUpperCase().split("");
    for (const letter of misspell.includes(english) ? letters.reverse() : letters) fireEvent.click(tile(letter));
    fireEvent.click(screen.getByRole("button", { name: /הבא|סיום/ }));
  }
  // The result reaches the server through the Play Device's progress queue.
  if (online) await waitFor(() => expect(savedMockTestCount(kv)).toBe(saved + 1));
  return asked;
}

const LEVEL_NAMES: Record<Level, string> = { easy: "קל", medium: "בינוני", hard: "קשה", expert: "מומחה" };
/** The Difficulty buttons, opening their section if it's closed. */
function levelButtons() {
  if (!screen.queryByRole("button", { name: /בינוני/ })) fireEvent.click(screen.getByRole("button", { name: "רמת קושי" }));
  return screen.getAllByRole("button").filter((b) => Object.values(LEVEL_NAMES).some((name) => b.textContent!.endsWith(name)));
}
/** Chooses a Difficulty on a page that shows the Difficulty buttons. */
export const setLevel = (level: Level) => fireEvent.click(levelButtons().find((b) => b.textContent!.endsWith(LEVEL_NAMES[level]))!);
/** The Hebrew name of the chosen Difficulty. */
export const level = () => Object.values(LEVEL_NAMES).find((name) => levelButtons().find((b) => b.getAttribute("aria-pressed") === "true")!.textContent!.endsWith(name));

/** Lets the app's own short delays pass in real time (where only Date is faked). */
export const pause = (ms: number) => act(() => new Promise<void>((done) => setTimeout(done, ms)));
/** Plays a whole Memory game by turning pairs of cards until every card is matched. */
export async function playMemory() {
  const cards = () => within(screen.getByRole("group", { name: "קלפים" })).getAllByRole("button");
  const hidden = () => cards().filter((c) => textOf(c) === "❓");
  for (let tries = 0; hidden().length > 0; tries++) {
    if (tries > 10) throw new Error(cards().map((c) => c.textContent).join("|"));
    const [first, ...rest] = hidden();
    for (const second of rest) {
      fireEvent.click(first);
      fireEvent.click(second);
      await pause(950);
      if (textOf(first) !== "❓") break;
    }
  }
  await screen.findByText("!כל הכבוד");
}
