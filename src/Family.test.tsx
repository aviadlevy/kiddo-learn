import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, screen, fireEvent, within, act, waitFor } from "@testing-library/react";
import App from "./App";
import { createDeviceTransport } from "./family/transport";
import { callApi, fakeFetch, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { createFamily, openDevice, reopenApp, shownCode } from "./test/familyApp";

async function joinWithCode(kv: KV, code: string) {
  openDevice(kv);
  fireEvent.change(screen.getByLabelText("קוד הצטרפות"), { target: { value: code } });
  fireEvent.click(screen.getByRole("button", { name: "הצטרפו" }));
}

/** Renames the first Child as a Parent Device elsewhere would. */
async function renameFirstChild(kv: KV, parentCode: string, nickname: string) {
  const api = callApi(kv);
  const { children } = (await (await api("GET", "/api/family", { code: parentCode })).json()) as { children: { child: { id: string } }[] };
  await api("PUT", `/api/family/children/${children[0].child.id}`, { code: parentCode, body: JSON.stringify({ nickname, emoji: "🧒" }) });
}

describe("Family sync", () => {
  afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

  it("a Parent creates a Family and sees both codes as QR and as text", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);

    expect(parentCode).toMatch(/^[0-9a-z]{4}(-[0-9a-z]{4}){6}$/);
    expect(childCode).not.toBe(parentCode);
    expect(within(screen.getByRole("figure", { name: "קוד הורה" })).getByRole("img", { name: /^QR/ })).toBeTruthy();
    expect(within(screen.getByRole("figure", { name: "קוד משחק" })).getByRole("img", { name: /^QR/ })).toBeTruthy();
    expect(screen.getByText(/קוד משחק/)).toBeTruthy();
    expect(screen.getByText(/מכשיר הורה/)).toBeTruthy();
  });

  it("a second device joins as a Parent Device with the Parent Code", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    await joinWithCode(kv, parentCode);

    expect(await screen.findByText(/מכשיר הורה/)).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "ילדים" })).getByRole("group", { name: "Jane" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "עריכת המילה Dog" })).toBeTruthy();
  });

  it("a device joins as a Play Device with the Play Code, and Settings becomes read-only", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);

    expect(await screen.findByText(/המכשיר של Jane/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "עריכת המילה Dog" })).toBeNull();
    expect(screen.queryByText("הוסיפו מילה חדשה")).toBeNull();
    expect(screen.queryByRole("figure", { name: "קוד משחק" })).toBeNull();
    expect(screen.queryByRole("button", { name: "צרו משפחה" })).toBeNull();
    // Difficulty stays the Child's own choice.
    reopenApp(kv, "/vocabulary");
    expect(screen.getByText("רמת קושי")).toBeTruthy();
  });

  it("joins by opening the code's QR link", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    openDevice(kv, `/join#${childCode}`);

    expect(await screen.findByText(/שלום Jane/)).toBeTruthy();
  });

  it("a code typed with spaces and capitals is kept and shared in its dashed form", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    await joinWithCode(kv, `  ${parentCode.toUpperCase().replace(/-/g, " ")} `);

    expect(await screen.findByText(/מכשיר הורה/)).toBeTruthy();
    expect(shownCode("קוד הורה")).toBe(parentCode);
  });

  it("a device that kept a typed code from before shows it in its dashed form", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    const typed = parentCode.toUpperCase().replace(/-/g, " ");
    const saved = JSON.parse(localStorage.getItem("family-device")!);
    localStorage.setItem("family-device", JSON.stringify({ ...saved, code: typed, shareCodes: { parent: typed } }));
    reopenApp(kv, "/settings");

    expect(shownCode("קוד הורה")).toBe(parentCode);
  });

  it("joins by a link whose code was percent-encoded", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    openDevice(kv, `/join#${encodeURIComponent(` ${childCode.replace(/-/g, " ")} `)}`);

    expect(await screen.findByText(/שלום Jane/)).toBeTruthy();
  });

  it.each(["/join", "/join#---", "/join#%"])("a Join Link with no code (%s) says so and asks nothing of the server", async (link) => {
    const kv = memoryKV();
    const fetchApi = vi.fn(fakeFetch(kv));
    openDevice(fetchApi, link);

    expect((await screen.findByRole("alert")).textContent).toContain("אין קוד");
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("opening another Join Link on the join page tries the new code", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    openDevice(kv, "/join#aaaa-aaaa-aaaa-aaaa-aaaa-aaaa-aaaa");
    expect((await screen.findByRole("alert")).textContent).toContain("הקוד לא נמצא");

    act(() => { window.location.hash = childCode; });

    expect(await screen.findByText(/שלום Jane/)).toBeTruthy();
  });

  it("a device already in a Family can't join another one, so the Play Code isn't lost", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    reopenApp(kv, `/join#${childCode}`);

    expect((await screen.findByRole("alert")).textContent).toContain("כבר במשפחה");
    reopenApp(kv, "/settings");
    expect(shownCode("קוד משחק")).toBe(childCode);
    expect(screen.getByText(/מכשיר הורה/)).toBeTruthy();
  });

  it("refuses an unknown code and stays a Guest Device", async () => {
    const kv = memoryKV();
    await joinWithCode(kv, "aaaa-aaaa-aaaa-aaaa-aaaa-aaaa-aaaa");

    expect((await screen.findByRole("alert")).textContent).toContain("הקוד לא נמצא");
    expect(screen.getByRole("button", { name: "צרו משפחה" })).toBeTruthy();
  });

  it("the Play Device shows the nickname on the home page after sync, and picks up a change when the app opens", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Jane/);

    await renameFirstChild(kv, parentCode, "Janie");
    reopenApp(kv);
    expect(await screen.findByText(/שלום Janie/)).toBeTruthy();
  });

  it("picks up a change when the app becomes visible again", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Jane/);

    await renameFirstChild(kv, parentCode, "Janie");
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(await screen.findByText(/המכשיר של Janie/)).toBeTruthy();
  });

  it("a Parent resets the codes after confirming, and gets new codes", async () => {
    const kv = memoryKV();
    const old = await createFamily(kv);
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "אפסו את הקודים" }));
    expect(shownCode("קוד משחק")).toBe(old.childCode);

    confirm.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: "אפסו את הקודים" }));
    await waitFor(() => expect(shownCode("קוד משחק")).not.toBe(old.childCode));
    expect(shownCode("קוד הורה")).not.toBe(old.parentCode);
    expect((await callApi(kv)("GET", "/api/family", { code: shownCode("קוד משחק") })).status).toBe(200);
  });

  it("a Play Device can't reset the codes", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Jane/);
    expect(screen.queryByRole("button", { name: "אפסו את הקודים" })).toBeNull();
  });

  it("a device joined with an old code is told it was removed and becomes a Guest Device", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Jane/);

    await callApi(kv)("POST", "/api/family/codes", { code: parentCode });
    reopenApp(kv);
    expect((await screen.findByRole("alert")).textContent).toContain("המכשיר הוסר מהמשפחה");
    reopenApp(kv, "/settings");
    expect(screen.getByRole("button", { name: "הצטרפו" })).toBeTruthy();
  });

  it("the creating Parent Device leaves after confirming a warning about the Play Code, then can join again", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(kv);
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "צאו מהמשפחה" }));
    expect(confirm.mock.calls[0][0]).toContain("קוד המשחק");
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

  it("a Parent Device that never held the Play Code leaves without the Play Code warning", async () => {
    const kv = memoryKV();
    const { parentCode } = await createFamily(kv);
    await joinWithCode(kv, parentCode);
    await screen.findByText(/מכשיר הורה/);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "צאו מהמשפחה" }));
    expect(confirm.mock.calls[0][0]).not.toContain("קוד המשחק");
    expect(screen.getByRole("button", { name: "הצטרפו" })).toBeTruthy();
  });

  it("a Play Device leaves after confirming, and can join again with another code", async () => {
    const kv = memoryKV();
    const { parentCode, childCode } = await createFamily(kv);
    await joinWithCode(kv, childCode);
    await screen.findByText(/המכשיר של Jane/);

    vi.spyOn(window, "confirm").mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "צאו מהמשפחה" }));
    fireEvent.change(screen.getByLabelText("קוד הצטרפות"), { target: { value: parentCode } });
    fireEvent.click(screen.getByRole("button", { name: "הצטרפו" }));
    expect(await screen.findByText(/מכשיר הורה/)).toBeTruthy();
  });

  describe("Join Link", () => {
    const joinLinkOf = (code: string) => `${window.location.origin}/join#${code}`;
    const shareButton = (name: "קוד הורה" | "קוד משחק") =>
      within(screen.getByRole("figure", { name })).getByRole("button", { name: "שתפו קישור" });


    /** Over plain http: no share sheet, no Clipboard API; `copies` is what `document.execCommand("copy")` returns. */
    function overHttp(copies: boolean) {
      vi.stubGlobal("navigator", { ...navigator, share: undefined, clipboard: undefined });
      const copied: string[] = [];
      Object.defineProperty(document, "execCommand", {
        configurable: true,
        value: vi.fn((command: string) => {
          if (command === "copy" && copies) copied.push((document.body.lastElementChild as HTMLTextAreaElement).value);
          return copies;
        }),
      });
      return copied;
    }

    afterEach(() => {
      vi.unstubAllGlobals();
      delete (document as { execCommand?: unknown }).execCommand;
    });

    it("opens the share sheet with the Play Code's join link, without a warning", async () => {
      const kv = memoryKV();
      const { childCode } = await createFamily(kv);
      const share = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal("navigator", { ...navigator, share });
      const confirm = vi.spyOn(window, "confirm");

      fireEvent.click(shareButton("קוד משחק"));

      await waitFor(() => expect(share).toHaveBeenCalledWith({ url: joinLinkOf(childCode) }));
      expect(confirm).not.toHaveBeenCalled();
    });

    it("over http, copies the join link and says so", async () => {
      const kv = memoryKV();
      const { childCode } = await createFamily(kv);
      const copied = overHttp(true);

      fireEvent.click(shareButton("קוד משחק"));

      expect(await within(screen.getByRole("figure", { name: "קוד משחק" })).findByText("הקישור הועתק")).toBeTruthy();
      expect(copied).toEqual([joinLinkOf(childCode)]);
    });

    it("falls back to copying when the share sheet fails for another reason", async () => {
      const kv = memoryKV();
      const { childCode } = await createFamily(kv);
      const copied = overHttp(true);
      vi.stubGlobal("navigator", { ...navigator, share: vi.fn().mockRejectedValue(new DOMException("no activation", "NotAllowedError")) });

      fireEvent.click(shareButton("קוד משחק"));

      expect(await within(screen.getByRole("figure", { name: "קוד משחק" })).findByText("הקישור הועתק")).toBeTruthy();
      expect(copied).toEqual([joinLinkOf(childCode)]);
    });

    it("after a code reset, the card drops the old link and its copied message", async () => {
      const kv = memoryKV();
      const { childCode } = await createFamily(kv);
      overHttp(true);
      fireEvent.click(shareButton("קוד משחק"));
      await screen.findByText("הקישור הועתק");

      vi.spyOn(window, "confirm").mockReturnValue(true);
      fireEvent.click(screen.getByRole("button", { name: "אפסו את הקודים" }));
      await waitFor(() => expect(shownCode("קוד משחק")).not.toBe(childCode));

      expect(screen.queryByText("הקישור הועתק")).toBeNull();
      expect(screen.queryByText(joinLinkOf(childCode))).toBeNull();
    });

    it("over http, when copying fails too, shows the join link as text to copy by hand", async () => {
      const kv = memoryKV();
      const { childCode } = await createFamily(kv);
      overHttp(false);

      fireEvent.click(shareButton("קוד משחק"));

      expect(await within(screen.getByRole("figure", { name: "קוד משחק" })).findByText(joinLinkOf(childCode))).toBeTruthy();
      expect(screen.queryByText("הקישור הועתק")).toBeNull();
    });

    it("warns before sharing the Parent Code, and shares nothing when the Parent declines", async () => {
      const kv = memoryKV();
      const { parentCode } = await createFamily(kv);
      const share = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal("navigator", { ...navigator, share });
      const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);

      fireEvent.click(shareButton("קוד הורה"));
      expect(confirm.mock.calls[0][0]).toContain("רשימות המילים");
      expect(share).not.toHaveBeenCalled();

      confirm.mockReturnValueOnce(true);
      fireEvent.click(shareButton("קוד הורה"));
      await waitFor(() => expect(share).toHaveBeenCalledWith({ url: joinLinkOf(parentCode) }));
    });

    it("cancelling the share sheet shows nothing", async () => {
      const kv = memoryKV();
      await createFamily(kv);
      const share = vi.fn().mockRejectedValue(new DOMException("cancelled", "AbortError"));
      vi.stubGlobal("navigator", { ...navigator, share });

      fireEvent.click(shareButton("קוד משחק"));

      await waitFor(() => expect(share).toHaveBeenCalled());
      const card = within(screen.getByRole("figure", { name: "קוד משחק" }));
      expect(card.queryByText("הקישור הועתק")).toBeNull();
      expect(card.queryByText(/\/join#/)).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  it("a Play Device saved by the single-Child app keeps playing as that Child, and its queued writes are recorded on them", async () => {
    const kv = memoryKV();
    const api = callApi(kv);
    const { parentCode, childCode } = await createFamily(kv);
    const read = async () => (await (await api("GET", "/api/family", { code: parentCode })).json()) as {
      children: { child: { id: string; nickname: string }; progress: object; activity: object }[];
    };
    const { child } = (await read()).children[0];
    // What the app before several Children kept on a Play Device, with answers given offline still waiting to be sent.
    cleanup();
    localStorage.clear();
    localStorage.setItem("family-device", JSON.stringify({
      code: childCode,
      shareCodes: {},
      state: { role: "child", child: { ...child, activeListId: null, listLocked: false }, lists: [], wordBank: { added: {}, edits: {} }, progress: { dog: 0 }, mockTests: {} },
      activity: { date: "2026-11-08", levels: { easy: { answers: 1, correct: 0 } }, rounds: {}, mistakes: { dog: 1 } },
    }));
    localStorage.setItem("progress-queue", JSON.stringify([
      { kind: "word", word: "dog", correctStreak: 0 },
      { kind: "activity", date: "2026-11-08", levels: { easy: { answers: 1, correct: 0 } }, rounds: {}, mistakes: { dog: 1 } },
    ]));

    reopenApp(kv);
    expect(await screen.findByText(/שלום Jane/)).toBeTruthy();
    await waitFor(async () => expect((await read()).children[0]).toMatchObject({
      progress: { dog: 0 },
      activity: { "2026-11-08": { mistakes: { dog: 1 } } },
    }));
  });

  it("a Guest Device keeps working with no Family and no server", async () => {
    window.history.pushState({}, "", "/settings");
    const offline: typeof fetch = () => Promise.reject(new TypeError("offline"));
    render(<App transport={createDeviceTransport(offline)} />);

    expect(screen.getByRole("button", { name: "עריכת המילה Dog" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("כינוי הילד/ה"), { target: { value: "Jane" } });
    fireEvent.click(within(screen.getByRole("form", { name: "יצירת משפחה" })).getByRole("radio", { name: "א׳" }));
    fireEvent.click(screen.getByRole("button", { name: "צרו משפחה" }));
    expect((await screen.findByRole("alert")).textContent).toContain("אין חיבור");
  });
});
