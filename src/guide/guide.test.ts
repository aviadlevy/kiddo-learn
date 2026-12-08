import { describe, expect, it } from "vitest";
import { LINES, greetingPrefix, screenLineId } from "./lines";
import { MOTION } from "./style";
import manifest from "./voice/manifest.json";

const VOICE_FILES = Object.keys(import.meta.glob("./voice/*.m4a", { query: "?url" }));
const isLine = (id: string) => Object.keys(LINES).includes(id); // not `in`: that also finds Object.prototype's keys

describe("Pandi's lines", () => {
  // Measured in a 360px phone's corner bubble: 34 characters is the longest that stays within two lines.
  it.each(Object.entries(LINES))("%s fits two lines of a phone's bubble", (_, { text }) => {
    expect(text.length).toBeLessThanOrEqual(34);
  });

  it.each([
    ["/", "subjects"], ["/english", "english"], ["/math", "math"], ["/math/clock", "clock"], ["/math/multiply", "math-round"],
    ["/letters", "letters"], ["/vocabulary", "vocabulary"], ["/reading", "reading"], ["/memory", "memory"], ["/match", "match"],
    ["/spelling", "spelling"], ["/mock-test", "mock-test-end"], ["/progress", "progress"], ["/settings", "fallback"],
  ])("%s has the line %s", (pathname, id) => {
    expect(screenLineId(pathname)).toBe(id);
  });

  it("keeps the Child's nickname out of the spoken greeting", () => {
    expect(greetingPrefix("נועה")).toContain("נועה");
    expect(LINES.greeting.text).not.toMatch(/נועה|\$\{/);
  });
});

// Rendered on the Mac by scripts/render-pandi-voice.py: change a line's ipa, run it, listen, and commit the file.
describe("Pandi's voice", () => {
  it.each(Object.entries(LINES))("%s has a file rendered from its text and ipa", (id, { text, ipa }) => {
    expect(VOICE_FILES).toContain(`./voice/${id}.m4a`);
    expect(manifest[id as keyof typeof manifest]).toMatchObject({ text, ipa });
  });

  it("has no file or manifest entry for a line that's gone", () => {
    expect(Object.keys(manifest).filter((id) => !isLine(id))).toEqual([]);
    expect(VOICE_FILES.filter((file) => !isLine(file.slice("./voice/".length, -".m4a".length)))).toEqual([]);
  });
});

describe("Pandi's motion", () => {
  it.each(Object.entries(MOTION))("%s stands still under reduced motion", (_, classes) => {
    expect(classes).toMatch(/motion-reduce:(animate|transition)-none/);
  });
});
