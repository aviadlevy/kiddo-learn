import { describe, it, expect, afterEach } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { vocabularyWords } from "./data/learningData";
import { createDeviceTransport } from "./family/transport";
import { fakeFetch, memoryKV } from "../server/testServer";
import { familyWithList, joinedDevice } from "./test/familyApp";
import { textOf } from "./test/textOf";

const word = (english: string) => vocabularyWords.find((w) => w.english === english)!;

describe("Corrected built-in Words", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("Cap is a cap, and clothes are in Clothes", () => {
    expect(word("Cap").hebrew).toBe("כובע מצחייה");
    expect(["Shoe", "Hat", "Shirt", "Dress"].map((e) => word(e).category)).toEqual(["Clothes", "Clothes", "Clothes", "Clothes"]);
  });

  it("keep the progress saved under them before the correction, since a Word is its English", async () => {
    const kv = memoryKV();
    const { childCode } = await familyWithList(kv, ["Cap", "Shoe", "Dog"]);
    // Progress a Play Device saved before the correction, keyed by the Words' unchanged English.
    const transport = createDeviceTransport(fakeFetch(kv));
    const childId = (await transport.readFamily(childCode)).children[0].child.id;
    for (const english of ["cap", "shoe"]) await transport.saveProgress(childCode, childId, english, 0);

    await joinedDevice(kv, childCode, "/match");
    const tricky = await screen.findByRole("button", { name: /^🔁 מילים מאתגרות/ });
    expect(textOf(tricky)).toBe("🔁 מילים מאתגרות (2)");
    fireEvent.click(tricky);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Dog" })).toBeNull());
    expect(screen.getByRole("button", { name: "Cap" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "כובע מצחייה" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "נעל" })).toBeTruthy();
  });
});
