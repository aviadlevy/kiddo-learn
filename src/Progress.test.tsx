import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { countingFetch, createList, createFamily, familyWithList, joinedDevice, openDevice, takeMockTest } from "./test/familyApp";

const progressLink = () => screen.queryAllByRole("link", { name: "📈 התקדמות" })[0] ?? null;
const nextTest = () => screen.queryByRole("region", { name: "Next test" });
const listRow = (name: string) => within(screen.getByRole("region", { name: "Every Word List" })).getByRole("group", { name });

/** Lets a day pass on every device's clock. */
const nextDay = () => vi.setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000));

describe("Progress page", () => {
  beforeEach(() => {
    // Only Date is faked, so the app's own timers and waitFor still run; local days are deterministic.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 8, 10, 0));
  });
  afterEach(() => { cleanup(); localStorage.clear(); vi.useRealTimers(); });

  it("the Progress button shows on a Parent Device only", async () => {
    const kv = memoryKV();
    openDevice(countingFetch(kv), "/");
    expect(progressLink()).toBeNull();

    const { childCode } = await createFamily(countingFetch(kv));
    fireEvent.click(progressLink()!);
    expect(await screen.findByRole("heading", { name: "📈 התקדמות" })).toBeTruthy();
    // A new Family has nothing to show yet.
    expect(screen.getByText(/עוד אין נתונים/)).toBeTruthy();
    expect(nextTest()).toBeNull();

    await joinedDevice(countingFetch(kv), childCode, "/");
    expect(progressLink()).toBeNull();
  });

  it("shows the next test and every Word List after the Child took several Mock Tests", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"], "2026-11-12");
    await createList("Pets", ["Dog", "Cat"]);
    await createList("Past", ["Dog", "Sun"], "2026-11-01");
    await createList("Later", ["Cat", "Sun"], "2026-12-01");

    await joinedDevice(countingFetch(kv), childCode, "/");
    await takeMockTest(["Dog", "Cat"]);
    nextDay();
    fireEvent.click(screen.getAllByRole("link", { name: /בית/ })[0]);
    await takeMockTest();
    nextDay();
    fireEvent.click(screen.getAllByRole("link", { name: /בית/ })[0]);
    // Dog and Cat are now answered right twice in a row, so only Sun stays Tricky.
    await takeMockTest(["Sun"]);

    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    const next = (await screen.findByRole("region", { name: "Next test" }));
    expect(within(next).getByRole("heading", { level: 2 }).textContent).toBe("🎯 המבחן הבא: Test");
    // Two days have passed since the 8th: the 12th is 2 days away.
    expect(within(next).getByText("עוד 2 ימים")).toBeTruthy();
    expect(within(next).getByRole("img", { name: /ציוני מבחני תרגול/ }).getAttribute("aria-label")).toBe("ציוני מבחני תרגול: 1/3, 3/3, 2/3");
    expect(within(next).getByText("Sun")).toBeTruthy();
    expect(within(next).queryByText("Dog")).toBeNull();

    expect(listRow("Test").textContent).toMatch(/📊 2\/3/);
    expect(within(listRow("Test")).getByLabelText("ירידה")).toBeTruthy();
    expect(listRow("Test").textContent).toMatch(/🔁 1/);
    expect(listRow("Pets").textContent).toMatch(/עוד אין מבחן תרגול/);
    expect(listRow("Pets").textContent).toMatch(/🔁 0/);
  });

  it("the trend arrow points up after a better Mock Test, and is level after an equal one", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(countingFetch(kv), childCode, "/");
    await takeMockTest(["Dog"]);
    fireEvent.click(screen.getAllByRole("link", { name: /בית/ })[0]);
    await takeMockTest();

    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    await screen.findByRole("region", { name: "Every Word List" });
    expect(within(listRow("Test")).getByLabelText("עלייה")).toBeTruthy();
    // No list has a Test Date ahead, so there's no next test.
    expect(nextTest()).toBeNull();

    await joinedDevice(countingFetch(kv), childCode, "/");
    await takeMockTest();
    await joinedDevice(countingFetch(kv), parentCode, "/progress");
    await screen.findByRole("region", { name: "Every Word List" });
    expect(within(listRow("Test")).getByLabelText("ללא שינוי")).toBeTruthy();
  });
});
