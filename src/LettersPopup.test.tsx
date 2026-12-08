import { describe, it, expect, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "@/App";
import { createDeviceTransport } from "@/family/transport";
import { fakeFetch, memoryKV } from "../server/testServer";
import { openDevice, reopenApp } from "./test/familyApp";
import { textOf } from "./test/textOf";

const tile = (upper: string) => screen.getByRole("button", { name: new RegExp(`^${upper}`) });
const popup = () => screen.queryByRole("dialog");
/** Opens the pop-up from the letter's tile, as a tap would: the tile takes focus, then opens it. */
function openLetter(upper: string) {
  tile(upper).focus();
  fireEvent.click(tile(upper));
  return screen.getByRole("dialog", { name: `האות ${upper}` });
}

describe("The Letters pop-up is a dialog", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("is a modal dialog with Hebrew labels, and takes focus", () => {
    openDevice(memoryKV(), "/letters");
    const dialog = openLetter("B");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(within(dialog).getAllByRole("button").map((b) => textOf(b).trim())).toEqual(["השמעה 🔊", "◀ הקודם", "✕ סגירה", "הבא ▶"]);
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "✕ סגירה" }));
  });

  it("Escape closes it, stays on Letters, and gives focus back to the tile", async () => {
    openDevice(memoryKV(), "/letters");
    openLetter("B");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(popup()).toBeNull());
    expect(window.location.pathname).toBe("/letters");
    expect(document.activeElement).toBe(tile("B"));
  });

  it("browser Back closes it and stays on Letters, after Next and Previous too, focusing the letter last shown", async () => {
    openDevice(memoryKV(), "/letters");
    openLetter("B");
    fireEvent.click(screen.getByRole("button", { name: "הבא ▶" }));
    fireEvent.click(screen.getByRole("button", { name: "הבא ▶" }));
    fireEvent.click(screen.getByRole("button", { name: "◀ הקודם" }));
    expect(screen.getByRole("dialog", { name: "האות C" })).toBeTruthy();
    act(() => window.history.back());
    await waitFor(() => expect(popup()).toBeNull());
    expect(window.location.pathname).toBe("/letters");
    expect(screen.getByRole("heading", { name: /אותיות ABC/ })).toBeTruthy();
    expect(document.activeElement).toBe(tile("C"));
  });

  it("closing with ✕ leaves no extra Back step: Back then leaves Letters", async () => {
    const kv = memoryKV();
    openDevice(kv, "/");
    reopenApp(kv, "/letters");
    openLetter("A");
    fireEvent.click(screen.getByRole("button", { name: "✕ סגירה" }));
    await waitFor(() => expect(popup()).toBeNull());
    expect(window.location.pathname).toBe("/letters");
    act(() => window.history.back());
    await waitFor(() => expect(window.location.pathname).toBe("/"));
  });

  it("reloaded while open, it shows the same letter, and ✕ still takes one Back step off Letters", async () => {
    const kv = memoryKV();
    openDevice(kv, "/");
    reopenApp(kv, "/letters");
    openLetter("D");
    // A reload: the page mounts again over the same history entry.
    cleanup();
    render(<App transport={createDeviceTransport(fakeFetch(kv))} activityEveryMs={0} />);
    expect(screen.getByRole("dialog", { name: "האות D" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "✕ סגירה" }));
    await waitFor(() => expect(popup()).toBeNull());
    expect(document.activeElement).toBe(tile("D"));
    act(() => window.history.back());
    await waitFor(() => expect(window.location.pathname).toBe("/"));
  });

  it("Tab wraps inside the pop-up, and brings back focus it lost to the page", () => {
    openDevice(memoryKV(), "/letters");
    const dialog = openLetter("A");
    // On A, Previous is disabled, so the last button wraps to Listen.
    const next = within(dialog).getByRole("button", { name: "הבא ▶" });
    next.focus();
    fireEvent.keyDown(next, { key: "Tab" });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "השמעה 🔊" }));
    fireEvent.keyDown(document.activeElement!, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(next);
    // As when ◀ on A turns disabled under focus: focus falls to the page.
    next.blur();
    fireEvent.keyDown(document.body, { key: "Tab" });
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "השמעה 🔊" }));
  });
});
