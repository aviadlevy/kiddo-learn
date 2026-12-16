import { describe, it, expect, afterEach } from "vitest";
import { cleanup, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { afterDelay, askedWord, childRow, countingFetch as serverFetch, createList, familyWithList, joinedDevice, listRow, mockTestTile, openDevice, pickList, progressListRow, reopenApp, savedMockTestCount, takeMockTest, tile } from "./test/familyApp";
import { textOf, withEmoji } from "./test/textOf";

const trickyButton = () => screen.queryByRole("button", { name: /^🔁 מילים מאתגרות/ });

describe("Mock Test", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("the tile is hidden for All Words and shown for a Word List", async () => {
    const kv = memoryKV();
    openDevice(serverFetch(kv), "/english");
    expect(mockTestTile()).toBeNull();

    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(serverFetch(kv), childCode, "/english");
    expect(mockTestTile()).not.toBeNull();
  });

  it("asks every Word once and gives no help, even at easy", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(serverFetch(kv), childCode, "/english");
    fireEvent.click(mockTestTile()!);
    expect(screen.queryByRole("button", { name: /קל/ })).toBeNull();

    const first = askedWord().toUpperCase();
    // At easy, Spelling takes a wrong letter back off its slot after a moment; the Mock Test leaves it.
    afterDelay(800, () => fireEvent.click(tile(first[1])));
    expect(screen.getAllByRole("button", { name: first[1] }).filter((b) => (b as HTMLButtonElement).disabled)).toHaveLength(1);
    // Leaving and coming back starts the Mock Test afresh.
    fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);
    expect((await takeMockTest(kv)).sort()).toEqual(["Cat", "Dog", "Sun"]);
  });

  it("scores the test, makes the wrong Words Tricky, and the Parent Device sees the latest result", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(serverFetch(kv), childCode, "/english");
    await takeMockTest(kv, ["Dog"]);

    const result = screen.getByRole("status", { name: "תוצאת מבחן תרגול" });
    expect(within(result).getByText("2/3")).toBeTruthy();
    expect(within(result).getByText("Dog")).toBeTruthy();
    // Tricky Practice isn't offered inside the Mock Test, only around it.
    expect(trickyButton()).toBeNull();
    fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);
    expect(textOf(trickyButton())).toBe("🔁 מילים מאתגרות (1)");

    // The Parent Device shows it in the Child's row, for their Active List.
    await joinedDevice(serverFetch(kv), parentCode, "/settings");
    expect(textOf(within(childRow("Jane")).getByText(withEmoji(/📊 2\/3/)))).toMatch(/Dog/);
    // Results are per Child, so a Word List's own row shows none.
    expect(listRow("Test").textContent).not.toMatch(/📊/);

    await joinedDevice(serverFetch(kv), childCode, "/english");
    await takeMockTest(kv);
    await joinedDevice(serverFetch(kv), parentCode, "/settings");
    expect(textOf(within(childRow("Jane")).getByText(withEmoji(/📊/)))).toMatch(/^📊 3\/3 · \d{4}-\d{2}-\d{2}$/);
  });

  it("a result is saved against the list the Child picked, not the Parent's choice", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await createList("Pets", ["Dog", "Cat"]);
    await joinedDevice(serverFetch(kv), childCode, "/english");
    await pickList("Pets");
    await takeMockTest(kv, ["Dog"]);

    await joinedDevice(serverFetch(kv), parentCode, "/progress");
    expect(textOf(progressListRow("Pets"))).toMatch(/📊 1\/2/);
    expect(progressListRow("Test").textContent).not.toMatch(/📊/);
  });

  it("a result saved offline reaches the Parent Device once the Play Device is back online, even after a reload", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await familyWithList(serverFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(serverFetch(kv), childCode, "/english");

    // The fake server stops answering, as when the phone loses its internet.
    let online = false;
    const server = serverFetch(kv);
    const flakyFetch: typeof fetch = (input, init) => online ? server(input, init) : Promise.reject(new TypeError("Failed to fetch"));
    reopenApp(flakyFetch, "/english");
    const saved = savedMockTestCount(kv);
    await takeMockTest(kv, ["Sun"], { online: false });
    reopenApp(flakyFetch, "/english");
    expect(savedMockTestCount(kv)).toBe(saved);

    online = true;
    act(() => { window.dispatchEvent(new Event("online")); });
    await waitFor(() => expect(savedMockTestCount(kv)).toBe(saved + 1));

    await joinedDevice(serverFetch(kv), parentCode, "/settings");
    expect(textOf(within(childRow("Jane")).getByText(withEmoji(/📊/)))).toMatch(/^📊 2\/3 · .* · ❌ Sun$/);
  });
});
