import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { guideMode } from "./guide/Guide";
import { cheer, tilt } from "./guide/reaction";
import { HOLD_MS, MOTION, REACT_MS, SIZE } from "./guide/style";
import { LINES, greetingPrefix } from "./guide/lines";
import { afterDelay, countingFetch, familyWithList, joinedDevice, openDevice, reopenApp, takeMockTest } from "./test/familyApp";
import { APPLE_HEBREW, installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "./test/fakeSpeech";

const pandi = () => screen.queryByRole("button", { name: "פנדי: מה עושים כאן?" });
const bubble = (text: string) => screen.queryByText(text);
const listen = () => screen.queryByRole("button", { name: "השמעה" });
/** Pandi's picture inside his button. */
const him = () => pandi()!.querySelector("img")!;

describe("Pandi, the Guide", () => {
  let speech: FakeSpeech;
  beforeEach(() => { speech = installFakeSpeech(); });
  afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); removeFakeSpeech(); });

  it.each([
    ["/", "corner"], ["/english", "corner"], ["/math", "corner"], ["/progress", "corner"],
    ["/match", "tab"], ["/spelling", "tab"], ["/memory", "tab"], ["/letters", "tab"], ["/reading", "tab"], ["/vocabulary", "tab"],
    ["/math/clock", "tab"], ["/math/multiply", "tab"],
    ["/mock-test", null], ["/settings", null], ["/join", null], ["/nowhere", null],
  ])("on %s shows as %s", (pathname, mode) => {
    expect(guideMode(pathname)).toBe(mode);
  });

  it("opens the screen's bubble by itself once a session, then on a tap", () => {
    const kv = memoryKV();
    openDevice(kv, "/english");
    expect(bubble(LINES.english.text)).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "סגירה" }));
    expect(bubble(LINES.english.text)).toBeNull();

    reopenApp(kv, "/english");
    expect(bubble(LINES.english.text)).toBeNull();
    fireEvent.click(pandi()!);
    expect(bubble(LINES.english.text)).not.toBeNull();
  });

  it("opens a round's bubble only on a tap", () => {
    openDevice(memoryKV(), "/match");
    expect(bubble(LINES.match.text)).toBeNull();
    fireEvent.click(pandi()!);
    expect(bubble(LINES.match.text)).not.toBeNull();
  });

  it("greets the Playing Child by nickname on the first open of /, then says what to do there", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Dog", "Cat"]);
    await joinedDevice(kv, childCode, "/");
    // Joining passed through / already; a new session on the joined phone starts fresh.
    sessionStorage.clear();
    reopenApp(kv, "/");
    expect(bubble(`${greetingPrefix("Jane")} ${LINES.greeting.text}`)).not.toBeNull();
    fireEvent.click(pandi()!);
    fireEvent.click(pandi()!);
    expect(bubble(LINES.subjects.text)).not.toBeNull();
  });

  it("greets a Child picked on / after it opened", async () => {
    const kv = memoryKV();
    const { parentCode } = await familyWithList(kv, ["Dog", "Cat"]);
    await joinedDevice(kv, parentCode, "/");
    sessionStorage.clear();
    reopenApp(kv, "/");
    expect(bubble(LINES.subjects.text)).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^משחק\/ת עכשיו/ }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: /Jane/ }));
    expect(await screen.findByText(`${greetingPrefix("Jane")} ${LINES.greeting.text}`)).toBeTruthy();
  });

  it("plays his line's file on 🔊 only, also on a device without a Hebrew voice, cutting device speech", () => {
    openDevice(memoryKV(), "/english");
    expect(speech.played).toEqual([]);
    const cancels = speech.cancels;
    fireEvent.click(listen()!);
    expect(speech.played).toEqual(["english"]);
    expect(speech.cancels).toBe(cancels + 1);
    expect(speech.spoken).toEqual([]);
  });

  it("stays silent, without the device voice, when the phone refuses his audio", async () => {
    speech.voices = [APPLE_HEBREW];
    speech.playResult = () => Promise.reject(new DOMException("not allowed", "NotAllowedError"));
    openDevice(memoryKV(), "/english");
    fireEvent.click(listen()!);
    await Promise.resolve();
    expect(speech.played).toEqual(["english"]);
    expect(speech.spoken).toEqual([]);
  });

  it("cheer: the same Pandi grows in place with his bubble, then shrinks back", () => {
    openDevice(memoryKV(), "/match");
    expect(him().className).toContain(SIZE.tab);
    afterDelay(REACT_MS, () => {
      act(() => cheer());
      expect(him().className).toContain(SIZE.react);
      expect(him().className).toContain(MOTION.cheer);
      expect(bubble(LINES.cheer.text)).not.toBeNull();
      expect(document.querySelectorAll(`img[src="${him().getAttribute("src")}"]`)).toHaveLength(1); // no second Pandi
    });
    expect(him().className).toContain(SIZE.tab);
    expect(bubble(LINES.cheer.text)).toBeNull();
  });

  it("tilt: the tab stays its size and tilts with a small bubble, then stands back up", () => {
    openDevice(memoryKV(), "/match");
    afterDelay(REACT_MS, () => {
      act(() => tilt());
      expect(him().className).toContain(SIZE.tab);
      expect(him().className).toContain(MOTION.tilt);
      expect(bubble(LINES.wrong.text)!.className).toContain("pointer-events-none");
    });
    expect(him().className).toContain(MOTION.idle);
    expect(bubble(LINES.wrong.text)).toBeNull();
  });

  it("still speaks on 🔊 while Mute is on, in Math too (Math's old 🔇 key carries over)", () => {
    speech.voices = [APPLE_HEBREW];
    localStorage.setItem("math-mute", "1");
    reopenApp(memoryKV(), "/math");
    expect(bubble(LINES.math.text)).not.toBeNull();
    fireEvent.click(listen()!);
    expect(speech.played).toEqual(["math"]);
  });

  it("a long press picks him up and a drag moves him to the side he's let go nearer, kept on the device; no bubble opens", () => {
    const kv = memoryKV();
    openDevice(kv, "/match");
    const where = () => pandi()!.parentElement!.style;
    expect(where().left).toContain("1 *"); // first place: the start (right) side
    afterDelay(HOLD_MS, () => fireEvent.pointerDown(pandi()!, { button: 0, isPrimary: true, clientX: 0, clientY: 0 }));
    expect(him().className).toContain(SIZE.held);
    fireEvent.pointerMove(pandi()!, { isPrimary: true, clientX: 10, clientY: 300 });
    expect(where().left).toBe("10px"); // under the finger
    fireEvent.pointerUp(pandi()!, { isPrimary: true });
    fireEvent.click(pandi()!);
    expect(bubble(LINES.match.text)).toBeNull();
    expect(where().left).toContain("0 *");
    fireEvent.click(pandi()!); // the next tap (or Enter) is a tap again, even with no pointerdown before it
    expect(bubble(LINES.match.text)!.closest("[role=status]")!.className).toContain("left-["); // opening toward the screen // jsdom measures him at 0,0: the left side
    expect(JSON.parse(localStorage.getItem("guide-place")!).x).toBe(0);

    reopenApp(kv, "/english");
    expect(where().left).toContain("0 *");
  });

  it("a second finger, a reaction or leaving the screen mid-press never leaves him held", () => {
    openDevice(memoryKV(), "/match");
    afterDelay(HOLD_MS, () => fireEvent.pointerDown(pandi()!, { button: 0, isPrimary: false }));
    expect(him().className).not.toContain(SIZE.held);

    afterDelay(HOLD_MS, () => {
      fireEvent.pointerDown(pandi()!, { button: 0, isPrimary: true });
      act(() => tilt());
    });
    expect(him().className).not.toContain(SIZE.held);

    afterDelay(HOLD_MS, () => {
      fireEvent.pointerDown(pandi()!, { button: 0, isPrimary: true });
      fireEvent.click(screen.getAllByRole("link", { name: /הגדרות/ })[0]);
    });
    fireEvent.click(screen.getAllByRole("link", { name: /Kiddo Learn/ })[0]);
    expect(him().className).not.toContain(SIZE.held);
    expect(pandi()!.parentElement!.style.translate).not.toBe("");
  });

  it("comes back to a hub where another Guide (the Mock Test's end) put him", () => {
    openDevice(memoryKV(), "/english");
    fireEvent.click(screen.getAllByRole("link", { name: /הגדרות/ })[0]);
    localStorage.setItem("guide-place", JSON.stringify({ x: 0, y: 0.5 }));
    fireEvent.click(screen.getAllByRole("link", { name: /Kiddo Learn/ })[0]);
    expect(pandi()!.parentElement!.style.left).toContain("0 *");
  });

  it("a press shorter than the hold, or one that moves first (a scroll), stays a tap", () => {
    openDevice(memoryKV(), "/match");
    afterDelay(HOLD_MS, () => {
      fireEvent.pointerDown(pandi()!, { button: 0, isPrimary: true, clientX: 100, clientY: 100 });
      fireEvent.pointerMove(pandi()!, { isPrimary: true, clientX: 100, clientY: 130 });
    });
    expect(him().className).not.toContain(SIZE.held);
    fireEvent.pointerUp(pandi()!, { isPrimary: true });
    fireEvent.click(pandi()!);
    expect(bubble(LINES.match.text)).not.toBeNull();
    expect(localStorage.getItem("guide-place")).toBeNull();
  });

  it("stays away during a Mock Test and appears at its end", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat"]);
    await joinedDevice(countingFetch(kv), childCode, "/english");
    fireEvent.click(screen.getByRole("link", { name: /Mock Test/ }));
    expect(pandi()).toBeNull();
    fireEvent.click(screen.getAllByRole("link", { name: "🏠 אנגלית" })[0]);
    await takeMockTest(kv);
    // Not under the round's full-screen moment: he comes once it's closed.
    expect(pandi()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "המשך ◀" }));
    expect(pandi()).not.toBeNull();
    expect(bubble(LINES["mock-test-end"].text)).not.toBeNull();
  });
});
