import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import App from "./App";
import { createDeviceTransport } from "./family/transport";
import { callApi, fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";

/** One phone: its own device storage, talking to the shared fake server. */
function openDevice(kv: KV, route = "/settings") {
  cleanup();
  localStorage.clear();
  window.history.pushState({}, "", route);
  return render(<App transport={createDeviceTransport(fakeFetch(kv))} />);
}

/** Reopens the app on the same phone, keeping its device storage. */
function reopenApp(kv: KV, route = "/") {
  cleanup();
  window.history.pushState({}, "", route);
  return render(<App transport={createDeviceTransport(fakeFetch(kv))} />);
}

const shownCode = (name: "Parent Code" | "Child Code") =>
  within(screen.getByRole("figure", { name })).getByTestId("code").textContent!;

async function createFamily(kv: KV, nickname = "Noa") {
  openDevice(kv);
  fireEvent.change(screen.getByLabelText("כינוי הילד/ה"), { target: { value: nickname } });
  fireEvent.click(screen.getByRole("button", { name: "צרו משפחה" }));
  await screen.findByRole("figure", { name: "Child Code" });
  return { parentCode: shownCode("Parent Code"), childCode: shownCode("Child Code") };
}

async function joinWithCode(kv: KV, code: string) {
  openDevice(kv);
  fireEvent.change(screen.getByLabelText("קוד הצטרפות"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "הצטרפו" }));
}

describe("Family sync", () => {
  afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

  it("a Parent creates a Family and sees both codes as QR and as text", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);

    expect(parentCode).toMatch(/^[0-9a-z]{4}(-[0-9a-z]{4}){6}$/);
    expect(childCode).not.toBe(parentCode);
    expect(within(screen.getByRole("figure", { name: "Parent Code" })).getByRole("img")).toBeTruthy();
    expect(within(screen.getByRole("figure", { name: "Child Code" })).getByRole("img")).toBeTruthy();
    expect(screen.getByText(/מכשיר הורה/)).toBeTruthy();
  });

  it("a second device joins as a Parent Device with the Parent Code", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    await joinWithCode(kv, parentCode);

    expect(await screen.findByText(/מכשיר הורה/)).toBeTruthy();
    expect(screen.getByText(/Noa/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit Dog" })).toBeTruthy();
  });

  it("a device joins as a Child Device with the Child Code, and Settings becomes read-only", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);

    expect(await screen.findByText(/המכשיר של Noa/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit Dog" })).toBeNull();
    expect(screen.queryByText("הוסיפו מילה חדשה")).toBeNull();
    expect(screen.queryByRole("figure", { name: "Child Code" })).toBeNull();
    expect(screen.queryByRole("button", { name: "צרו משפחה" })).toBeNull();
    // Difficulty stays the Child's own choice.
    reopenApp(kv, "/vocabulary");
    expect(screen.getByText("רמת קושי")).toBeTruthy();
  });

  it("joins by opening the code's QR link", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    openDevice(kv, `/join#${childCode}`);

    expect(await screen.findByText(/שלום Noa/)).toBeTruthy();
  });

  it("a device already in a Family can't join another one, so the Child Code isn't lost", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    reopenApp(kv, `/join#${childCode}`);

    expect((await screen.findByRole("alert")).textContent).toContain("כבר במשפחה");
    reopenApp(kv, "/settings");
    expect(shownCode("Child Code")).toBe(childCode);
    expect(screen.getByText(/מכשיר הורה/)).toBeTruthy();
  });

  it("refuses an unknown code and stays a Guest Device", async () => {
    const kv = memoryKV();
    await joinWithCode(kv, "aaaa-aaaa-aaaa-aaaa-aaaa-aaaa-aaaa");

    expect((await screen.findByRole("alert")).textContent).toContain("הקוד לא נמצא");
    expect(screen.getByRole("button", { name: "צרו משפחה" })).toBeTruthy();
  });

  it("the Child Device shows the nickname on the home page after sync, and picks up a change when the app opens", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Noa/);

    await callApi(kv)("PUT", "/api/family/child", { code: parentCode, body: JSON.stringify({ nickname: "Noush" }) });
    reopenApp(kv);
    expect(await screen.findByText(/שלום Noush/)).toBeTruthy();
  });

  it("picks up a change when the app becomes visible again", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Noa/);

    await callApi(kv)("PUT", "/api/family/child", { code: parentCode, body: JSON.stringify({ nickname: "Noush" }) });
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(await screen.findByText(/המכשיר של Noush/)).toBeTruthy();
  });

  it("a Parent resets the codes after confirming, and gets new codes", async () => {
    const kv = memoryKV();
    const old = await createFamily(kv);
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "אפסו את הקודים" }));
    expect(shownCode("Child Code")).toBe(old.childCode);

    confirm.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: "אפסו את הקודים" }));
    await waitFor(() => expect(shownCode("Child Code")).not.toBe(old.childCode));
    expect(shownCode("Parent Code")).not.toBe(old.parentCode);
    expect((await callApi(kv)("GET", "/api/family", { code: shownCode("Child Code") })).status).toBe(200);
  });

  it("a Child Device can't reset the codes", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Noa/);
    expect(screen.queryByRole("button", { name: "אפסו את הקודים" })).toBeNull();
  });

  it("a device joined with an old code is told it was removed and becomes a Guest Device", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Noa/);

    await callApi(kv)("POST", "/api/family/codes", { code: parentCode });
    reopenApp(kv);
    expect((await screen.findByRole("alert")).textContent).toContain("המכשיר הוסר מהמשפחה");
    reopenApp(kv, "/settings");
    expect(screen.getByRole("button", { name: "הצטרפו" })).toBeTruthy();
  });

  it("the creating Parent Device leaves after confirming a warning about the Child Code, then can join again", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "צאו מהמשפחה" }));
    expect(confirm.mock.calls[0][0]).toContain("קוד הילד/ה");
    expect(screen.getByText(/מכשיר הורה/)).toBeTruthy();

    confirm.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: "צאו מהמשפחה" }));
    expect(screen.getByRole("button", { name: "הצטרפו" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    reopenApp(kv, "/settings");
    expect(screen.getByRole("button", { name: "הצטרפו" })).toBeTruthy();
    // The server is unchanged: the Family and its codes still work.
    expect((await callApi(kv)("GET", "/api/family", { code: childCode })).status).toBe(200);
  });

  it("a Parent Device that never held the Child Code leaves without the Child Code warning", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    await joinWithCode(kv, parentCode);
    await screen.findByText(/מכשיר הורה/);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "צאו מהמשפחה" }));
    expect(confirm.mock.calls[0][0]).not.toContain("קוד הילד/ה");
    expect(screen.getByRole("button", { name: "הצטרפו" })).toBeTruthy();
  });

  it("a Child Device leaves after confirming, and can join again with another code", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Noa/);

    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "צאו מהמשפחה" }));
    fireEvent.change(screen.getByLabelText("קוד הצטרפות"), { target: { value: parentCode } });
    fireEvent.click(screen.getByRole("button", { name: "הצטרפו" }));
    expect(await screen.findByText(/מכשיר הורה/)).toBeTruthy();
  });

  it("a Guest Device keeps working with no Family and no server", async () => {
    window.history.pushState({}, "", "/settings");
    const offline: typeof fetch = () => Promise.reject(new TypeError("offline"));
    render(<App transport={createDeviceTransport(offline)} />);

    expect(screen.getByRole("button", { name: "Edit Dog" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("כינוי הילד/ה"), { target: { value: "Noa" } });
    fireEvent.click(screen.getByRole("button", { name: "צרו משפחה" }));
    expect((await screen.findByRole("alert")).textContent).toContain("אין חיבור");
  });
});
