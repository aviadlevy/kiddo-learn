import { describe, it, expect, afterEach } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { callApi, memoryKV } from "../server/testServer";
import type { KV } from "../server/family";
import { readingSentences, vocabularyWords } from "./data/learningData";
import { afterDelay, countingFetch, createFamily, familyWithList, joinedDevice, mathAnswer, openDevice, playMathRound, playMemory, readFamily, reopenApp, rightMathAnswer, setLevel, settled, takeMockTest, tile } from "./test/familyApp";
import { PAGE_SIZE, albumStart, pointsFor, stickerAt } from "./stickers/stickers";
import { LINES } from "./guide/lines";

afterEach(() => { cleanup(); localStorage.clear(); });

const TOPIC = "/math/add-subtract-10";
const reveal = () => screen.queryByRole("dialog", { name: "מדבקה חדשה" });
const albumCard = () => screen.queryByRole("button", { name: /האלבום שלי/ });
const janeId = async (kv: KV, code: string) => (await readFamily<{ children: { child: { id: string } }[] }>(kv, code)).children[0].child.id;

/** Pastes the shown Sticker: its Album page opens, then המשך marks it seen. */
function paste() {
  fireEvent.click(within(reveal()!).getByRole("button", { name: /להדביק באלבום/ }));
  fireEvent.click(within(reveal()!).getByRole("button", { name: /המשך/ }));
}

/** The words on the pasting page's slots, "?" for an empty one. */
const pageSlots = () => within(within(reveal()!).getByRole("list", { name: "עמוד באלבום" })).getAllByRole("listitem").map((slot) => slot.textContent || slot.querySelector("img")!.alt);

/** Answers `count` Exercises of a Math round right at the first try. */
const answerRight = (count: number) => { for (let i = 0; i < count; i++) mathAnswer(rightMathAnswer()); };

/** Pairs every Word of the shown Match round with its Hebrew. */
function matchRound() {
  const english = () => within(screen.getByRole("group", { name: "אנגלית" })).getAllByRole("button");
  for (const word of english().map((b) => b.textContent!)) {
    fireEvent.click(english().find((b) => b.textContent === word)!);
    const hebrew = vocabularyWords.find((w) => w.english === word)!.hebrew;
    fireEvent.click(within(screen.getByRole("group", { name: "עברית" })).getAllByRole("button").find((b) => b.textContent === hebrew)!);
  }
}

describe("Stickers", () => {
  it("5 perfect easy Match rounds (5 Points each) earn the Child's first Sticker, revealed in the end-of-round moment, then kept in the album", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await joinedDevice(countingFetch(kv), childCode, "/match");
    for (let round = 1; round <= 4; round++) {
      matchRound();
      expect(reveal()).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: /סיבוב הבא/ }));
    }
    matchRound();

    const first = stickerAt(await janeId(kv, childCode), 0);
    expect(within(reveal()!).getByRole("img", { name: first.word })).toBeTruthy();
    // One moment: the round's end holds the reveal, with Pandi's line.
    expect(screen.getAllByRole("dialog")).toEqual([reveal()]);
    expect(reveal()!.textContent).toContain(LINES["round-end-sticker"].text);
    paste();
    expect(reveal()).toBeNull();

    reopenApp(countingFetch(kv), "/english");
    expect(albumCard()!.textContent).toContain("מדבקה אחת");
    expect(albumCard()!.textContent).toContain("עוד 25 נקודות למדבקה הבאה");
    expect(reveal()).toBeNull();
    fireEvent.click(albumCard()!);
    const page = within(screen.getByRole("dialog", { name: "האלבום שלי" })).getByRole("list", { name: "עמוד באלבום" });
    expect(within(page).getAllByRole("listitem").map((slot) => slot.textContent || slot.querySelector("img")!.alt)).toEqual([first.word, ..."???????"]);
  });

  it("a Sticker crossed mid-round waits for the round end; one from a round the Child left shows on English Home", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await joinedDevice(countingFetch(kv), childCode, TOPIC);
    playMathRound();
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    playMathRound();
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    answerRight(5);
    expect(reveal()).toBeNull();
    answerRight(5);
    expect(reveal()).toBeTruthy();
    paste();

    // The second Sticker is crossed mid-round (5 misses put the 50th right answer there), then the Child leaves the round.
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    playMathRound(5);
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    playMathRound();
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    answerRight(5);
    expect(reveal()).toBeNull();
    reopenApp(countingFetch(kv), "/english");
    expect(within(reveal()!).getByRole("img", { name: stickerAt(await janeId(kv, childCode), 1).word })).toBeTruthy();
  });

  it("Stickers earned in rounds the Child left show on English Home one after another", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await joinedDevice(countingFetch(kv), childCode, TOPIC);
    playMathRound();
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    playMathRound();
    // 9 right answers at most per left round, so no round ends: 25, 34, 43, 52.
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    answerRight(5);
    for (let left = 0; left < 3; left++) {
      reopenApp(countingFetch(kv), TOPIC);
      answerRight(9);
    }
    reopenApp(countingFetch(kv), "/english");
    const childId = await janeId(kv, childCode);
    for (const n of [0, 1]) {
      expect(within(reveal()!).getByRole("img", { name: stickerAt(childId, n).word })).toBeTruthy();
      paste();
    }
    expect(reveal()).toBeNull();
    expect(albumCard()!.textContent).toContain("2 מדבקות");
  });

  it("a full Animals album opens Knights & Princesses in the album, and Animals stays viewable", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    // Another phone's 51 Stickers, as the server keeps them.
    await callApi(kv)("PUT", "/api/family/activity", { code: childCode, body: JSON.stringify({ deviceId: "other-phone", date: "2026-11-08", levels: {}, rounds: {}, mistakes: {}, correctTotal: pointsFor(51) }) });
    await joinedDevice(countingFetch(kv), childCode, "/english");
    expect(albumCard()!.textContent).toContain("51 מדבקות");
    fireEvent.click(albumCard()!);
    const album = within(screen.getByRole("dialog", { name: "האלבום שלי" }));
    expect(album.getByRole("heading").textContent).toContain("אבירים ונסיכות");
    expect(album.getByText(/^1 מתוך 50/)).toBeTruthy();
    fireEvent.click(within(album.getByRole("group", { name: "אלבומים" })).getByRole("button", { name: /חיות/ }));
    expect(album.getByRole("heading").textContent).toContain("חיות");
    expect(album.getByText(/^50 מתוך 50/)).toBeTruthy();
  });

  it("pasting opens the Sticker's Album page, the earlier Stickers in their slots, and an album's first Sticker says it's a new album", async () => {
    for (const { before, heading } of [{ before: 3, heading: /^(?!אלבום חדש).*אלבום החיות/ }, { before: albumStart(1), heading: /^אלבום חדש!.*אלבום האבירים ונסיכות/ }]) {
      const kv = memoryKV();
      const { childCode } = await createFamily(countingFetch(kv));
      // Another phone's count, one Exercise short of the next Sticker once this phone's round ends.
      await callApi(kv)("PUT", "/api/family/activity", { code: childCode, body: JSON.stringify({ deviceId: "other-phone", date: "2026-11-08", levels: {}, rounds: {}, mistakes: {}, correctTotal: pointsFor(before + 1) - 10 }) });
      await joinedDevice(countingFetch(kv), childCode, TOPIC);
      answerRight(10);
      const childId = await janeId(kv, childCode);
      fireEvent.click(within(reveal()!).getByRole("button", { name: /להדביק באלבום/ }));
      expect(within(reveal()!).getByRole("heading").textContent).toMatch(heading);
      const start = before >= albumStart(1) ? albumStart(1) : 0;
      const earlier = Array.from({ length: before - start }, (_, i) => stickerAt(childId, start + i).word);
      expect(pageSlots()).toEqual([...earlier, stickerAt(childId, before).word, ..."?".repeat(PAGE_SIZE - 1 - earlier.length)]);
      // Pandi stays beside the page, silent: his line was said when the moment opened.
      expect(reveal()!.textContent).toContain(LINES["round-end-sticker"].text);
      fireEvent.click(within(reveal()!).getByRole("button", { name: /המשך/ }));
      expect(reveal()).toBeNull();
      cleanup();
      localStorage.clear();
    }
  });

  it("correct answers on two devices add up for the same Child", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await joinedDevice(countingFetch(kv), childCode, TOPIC);
    playMathRound();
    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    playMathRound();
    await settled(kv);

    // 20 on the first phone and 5 on the second earn the first Sticker.
    await joinedDevice(countingFetch(kv), childCode, TOPIC);
    answerRight(10);
    expect(reveal()).toBeTruthy();
  });

  it("the Subject picker and the Math hub show the album too, with the progress to the next Sticker", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await joinedDevice(countingFetch(kv), childCode, TOPIC);
    playMathRound(3);
    reopenApp(countingFetch(kv), "/math");
    expect(albumCard()!.textContent).toContain("0 מדבקות");
    expect(albumCard()!.textContent).toContain("עוד 18 נקודות למדבקה הבאה");
    reopenApp(countingFetch(kv), "/");
    expect(albumCard()!.textContent).toContain("עוד 18 נקודות למדבקה הבאה");
  });

  it("Match pays at the end of a round by its success rate, and nothing for a round the Child left", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await joinedDevice(countingFetch(kv), childCode, "/match");
    setLevel("hard");
    const english = within(screen.getByRole("group", { name: "אנגלית" })).getAllByRole("button")[0].textContent!;
    const hebrew = vocabularyWords.find((w) => w.english === english)!.hebrew;
    afterDelay(1000, () => {
      fireEvent.click(screen.getByRole("button", { name: english }));
      fireEvent.click(within(screen.getByRole("group", { name: "עברית" })).getAllByRole("button").find((b) => b.textContent !== hebrew)!);
    });
    // 5 pairs in 6 pairings on hard: round(10 × 5 ÷ 6) = 8.
    matchRound();
    fireEvent.click(screen.getByRole("button", { name: /סיבוב הבא/ }));
    // A next round left after one pair pays nothing.
    const next = within(screen.getByRole("group", { name: "אנגלית" })).getAllByRole("button")[0].textContent!;
    fireEvent.click(screen.getByRole("button", { name: next }));
    fireEvent.click(within(screen.getByRole("group", { name: "עברית" })).getByRole("button", { name: vocabularyWords.find((w) => w.english === next)!.hebrew }));
    reopenApp(countingFetch(kv), "/english");
    expect(albumCard()!.textContent).toContain("עוד 17 נקודות למדבקה הבאה");
  });

  it("a Mock Test pays its correct Words (2 each on hard) only on the day's first finished run of its Word List, on any device", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(countingFetch(kv), ["Dog", "Cat", "Sun"]);
    await joinedDevice(countingFetch(kv), childCode, "/spelling");
    setLevel("hard");
    reopenApp(countingFetch(kv), "/english");
    await takeMockTest(kv, ["Dog"]);
    reopenApp(countingFetch(kv), "/english");
    expect(albumCard()!.textContent).toContain("עוד 21 נקודות למדבקה הבאה");
    await takeMockTest(kv);
    reopenApp(countingFetch(kv), "/english");
    expect(albumCard()!.textContent).toContain("עוד 21 נקודות למדבקה הבאה");
    await settled(kv);

    // Another phone sees today's run on the list as synced, so its run pays nothing either.
    await joinedDevice(countingFetch(kv), childCode, "/english");
    await takeMockTest(kv);
    reopenApp(countingFetch(kv), "/english");
    expect(albumCard()!.textContent).toContain("עוד 21 נקודות למדבקה הבאה");
  });

  it("a finished Memory game pays 1 Point, and the Clock Lesson 2 on the day's first visit only", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await joinedDevice(countingFetch(kv), childCode, "/memory");
    await playMemory();
    reopenApp(countingFetch(kv), "/math/clock");
    reopenApp(countingFetch(kv), "/math/clock");
    reopenApp(countingFetch(kv), "/english");
    expect(albumCard()!.textContent).toContain("עוד 22 נקודות למדבקה הבאה");
  });

  it("a clean Spelling Word pays 3/4/5 Points by Difficulty, and a right Reading sentence 1, or 2 on hard", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await joinedDevice(countingFetch(kv), childCode, "/spelling");
    setLevel("medium");
    const asked = vocabularyWords.find((w) => screen.queryByText(w.hebrew))!.english;
    const letters = asked.toUpperCase().split("");
    for (const letter of letters) fireEvent.click(tile(letter));
    reopenApp(countingFetch(kv), "/reading");
    setLevel("hard");
    const sentence = screen.getByText(/______/).textContent!;
    fireEvent.click(screen.getByRole("button", { name: readingSentences.find((s) => s.sentence.replace("___", "______") === sentence)!.missingWord }));
    reopenApp(countingFetch(kv), "/english");
    expect(albumCard()!.textContent).toContain("עוד 19 נקודות למדבקה הבאה");
  });

  it("a Sticker's price grows 5 Points with each Album page", async () => {
    const kv = memoryKV();
    const { childCode } = await createFamily(countingFetch(kv));
    await callApi(kv)("PUT", "/api/family/activity", { code: childCode, body: JSON.stringify({ deviceId: "other-phone", date: "2026-11-08", levels: {}, rounds: {}, mistakes: {}, correctTotal: pointsFor(8) + 1 }) });
    await joinedDevice(countingFetch(kv), childCode, "/english");
    expect(albumCard()!.textContent).toContain("8 מדבקות");
    expect(albumCard()!.textContent).toContain("עוד 29 נקודות למדבקה הבאה");
  });

  it("a Guest Device and a Parent Device with no Playing Child show no album", async () => {
    openDevice(countingFetch(memoryKV()), "/english");
    expect(albumCard()).toBeNull();
    const kv = memoryKV();
    await createFamily(countingFetch(kv));
    reopenApp(countingFetch(kv), "/english");
    expect(albumCard()).toBeNull();
  });
});
