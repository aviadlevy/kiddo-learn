import { describe, it, expect, afterEach } from "vitest";
import { cleanup, screen, fireEvent, within } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import { createFamily, joinedDevice, openDevice, reopenApp } from "./test/familyApp";
import { textOf, withEmoji } from "./test/textOf";

const subjectCard = (name: RegExp) => screen.getByRole("link", { name });
const navLinks = () => within(screen.getByRole("navigation")).queryAllByRole("link").map(textOf);
const navButtons = () => within(screen.getByRole("navigation")).queryAllByRole("button").map(textOf);
/** Opens a nav bar dropdown and returns its activities. */
function dropdown(label: string) {
  fireEvent.click(within(screen.getByRole("navigation")).getByRole("button", { name: label }));
  return navLinks();
}
const logo = () => within(screen.getByRole("navigation")).getByRole("link", { name: /Kiddo Learn/ });

describe("Subjects", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("opens on the Subject picker, greeting the Playing Child, with a card per Subject", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await callApi(kv)("POST", "/api/family/children", { code: parentCode, body: JSON.stringify({ nickname: "John", emoji: "🦊" }) });
    openDevice(kv, `/join#${childCode}`);
    fireEvent.click(within(await screen.findByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: /Jane/ }));

    reopenApp(kv, "/");
    expect(await screen.findByText(withEmoji(/שלום Jane 🧒!/))).toBeTruthy();
    expect(subjectCard(/English/)).toBeTruthy();
    expect(subjectCard(/Math/)).toBeTruthy();
    // The picker has no English activities of its own.
    expect(screen.queryByRole("status", { name: "רשימה פעילה" })).toBeNull();

    fireEvent.click(await screen.findByRole("button", { name: "לא את/ה?" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: /John/ }));
    expect(await screen.findByText(withEmoji(/שלום John 🦊!/))).toBeTruthy();
  });

  it("the English card opens the English hub, and the logo leads back to the picker", async () => {
    openDevice(memoryKV(), "/");
    fireEvent.click(subjectCard(/English/));
    expect(window.location.pathname).toBe("/english");
    expect(await screen.findByText(withEmoji("📘 למידה"), { selector: "h2" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Memory Game/ })).toBeTruthy();

    fireEvent.click(logo());
    expect(window.location.pathname).toBe("/");
    expect(subjectCard(/Math/)).toBeTruthy();
  });

  it("the Math card opens the Math hub", async () => {
    openDevice(memoryKV(), "/");
    fireEvent.click(subjectCard(/Math/));
    expect(window.location.pathname).toBe("/math");
    expect(await screen.findByRole("heading", { level: 1, name: /חשבון/ })).toBeTruthy();
  });

  it("an old English address still opens its activity", async () => {
    openDevice(memoryKV(), "/spelling");
    expect(await screen.findByText(/Spelling/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Math/ })).toBeNull();
  });

  it("the nav bar shows only the current Subject's sections, and none on the picker", async () => {
    const kv = memoryKV();
    openDevice(kv, "/");
    expect(navButtons().filter((b) => /למידה|משחקים/.test(b!))).toEqual([]);
    expect(navLinks()).toEqual(expect.arrayContaining(["⚙️ הגדרות"]));

    reopenApp(kv, "/memory");
    expect(dropdown("🎮 משחקים")).toEqual(expect.arrayContaining(["🧠 זיכרון", "🔗 התאמה", "✏️ איות"]));

    reopenApp(kv, "/math");
    expect(navButtons().filter((b) => /למידה|משחקים/.test(b!))).toEqual([]);
    expect(navLinks()).not.toContain("🧠 זיכרון");
  });

  it("inside Math, the nav bar shows the playing Grade's Topics and Clock Lesson, following a Grade picked on the hub", async () => {
    openDevice(memoryKV(), "/math");
    const pickGrade = (letter: string) =>
      fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: letter }));
    pickGrade("א׳");
    expect(dropdown("🎮 תרגול")).toEqual(expect.arrayContaining([expect.stringContaining("חיבור וחיסור עד 10")]));
    expect(dropdown("📘 למידה")).toEqual(expect.arrayContaining([expect.stringContaining("השעון")]));

    pickGrade("ד׳");
    expect(await screen.findByRole("status", { name: "כיתה" })).toBeTruthy();
    expect(navLinks()).toEqual(expect.arrayContaining([expect.stringContaining("חילוק עם שארית")]));
    expect(navLinks()).not.toEqual(expect.arrayContaining([expect.stringContaining("חיבור וחיסור עד 10")]));
    expect(navButtons()).not.toContain("📘 למידה");
  });

  it("a Parent Device shows Settings and Progress on every Subject; a Play Device shows Settings only", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    for (const route of ["/", "/english", "/math"]) {
      reopenApp(kv, route);
      expect(navLinks()).toEqual(expect.arrayContaining(["⚙️ הגדרות", "📈 התקדמות"]));
    }
    await joinedDevice(kv, childCode, "/");
    expect(navLinks()).toContain("⚙️ הגדרות");
    expect(navLinks()).not.toContain("📈 התקדמות");
  });
});
