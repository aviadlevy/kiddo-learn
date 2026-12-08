import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import Emoji, { emojify } from "./components/Emoji";
import { emojiArt } from "./stickers/art";

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? sources(join(dir, e.name)) : /\.(tsx?|json)$/.test(e.name) ? [join(dir, e.name)] : []);

// Fluent Emoji has no family; these stay the system emoji.
const NO_FLUENT = new Set(["\u{1F46A}", "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}"]);

describe("Fluent 3D emoji", () => {
  afterEach(cleanup);

  it("every emoji in src/ has a picture (add a new one to src/stickers/emoji.json, then run scripts/fluent-emoji.ts)", () => {
    const missing = new Set<string>();
    for (const file of sources("src")) {
      for (const [emoji] of readFileSync(file, "utf8").matchAll(new RegExp("\\p{RGI_Emoji}", "gv"))) {
        if (!emojiArt(emoji) && !NO_FLUENT.has(emoji)) missing.add(`${emoji} in ${file}`);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it("draws the picture with the emoji as its alt text, and the plain emoji when there is none", () => {
    const noPicture = "\u{1FAE0}"; // escaped, so this file's own scan doesn't count it
    render(<p><Emoji char="🍎" /> <Emoji char={noPicture} /></p>);
    expect(screen.getByRole("img", { name: "🍎" }).getAttribute("src")).toContain("red-apple");
    expect(screen.getByText(noPicture)).toBeTruthy();
  });

  it("finds emoji in text, with or without U+FE0F, sequences whole", () => {
    render(<p>{emojify("✏️ איות ✏ 👩‍🏫 3️⃣ ◀")}</p>);
    expect(screen.getAllByRole("img").map((img) => img.getAttribute("alt"))).toEqual(["✏️", "✏", "👩‍🏫", "3️⃣"]);
    expect(screen.getByText(/◀/)).toBeTruthy();
  });
});
