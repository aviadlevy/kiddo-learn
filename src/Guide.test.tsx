import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { guideMode } from "./guide/Guide";
import { LINES, greetingPrefix } from "./guide/lines";
import { countingFetch, familyWithList, joinedDevice, openDevice, reopenApp, takeMockTest } from "./test/familyApp";
import { APPLE_HEBREW, installFakeSpeech, removeFakeSpeech, type FakeSpeech } from "./test/fakeSpeech";

const pandi = () => screen.queryByRole("button", { name: "פנדי: מה עושים כאן?" });
const bubble = (text: string) => screen.queryByText(text);
const listen = () => screen.queryByRole("button", { name: "השמעה" });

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
    expect(bubble(`${greetingPrefix("Noa")} ${LINES.greeting.text}`)).not.toBeNull();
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
    fireEvent.click(within(screen.getByRole("dialog", { name: "מי משחק/ת?" })).getByRole("button", { name: /Noa/ }));
    expect(await screen.findByText(`${greetingPrefix("Noa")} ${LINES.greeting.text}`)).toBeTruthy();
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

  it("follows Math's mute in Math", () => {
    speech.voices = [APPLE_HEBREW];
    localStorage.setItem("math-mute", "1");
    reopenApp(memoryKV(), "/math");
    expect(bubble(LINES.math.text)).not.toBeNull();
    expect(listen()).toBeNull();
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
