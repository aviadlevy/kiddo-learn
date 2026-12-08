import { describe, expect, it } from "vitest";
import { LINES, greetingPrefix, screenLineId } from "./lines";
import { MOTION } from "./style";
import { firstPlace, loadPlace, nearestPlace, placeStyle } from "./place";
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

describe("Pandi's place", () => {
  // A 360×740 phone whose nav bar ends at 69px; Pandi is 80px.
  const at = (left: number, top: number) => nearestPlace({ left, top, width: 80, height: 80 }, 360, 740, 69);

  it("snaps to the nearer side edge, keeping his height", () => {
    expect(at(20, 81 + 0.5 * (740 - 69 - 24 - 80))).toEqual({ x: 0, y: 0.5 });
    expect(at(250, 81)).toEqual({ x: 1, y: 0 });
  });

  it("stays under the nav bar and above the screen's bottom", () => {
    expect(at(250, 0).y).toBe(0);
    expect(at(20, 900).y).toBe(1);
  });

  it("lifted, stands 6.25rem higher, never above the nav bar", () => {
    expect(placeStyle({ x: 1, y: 0.5 }, 69, false).top).toBe("calc(81px + 0.5 * (100% - 93px))");
    expect(placeStyle({ x: 1, y: 0.5 }, 69, true).top).toBe("max(81px + 0.5 * (100% - 93px) - 6.25rem, 81px + 0.5 * 10rem)");
  });

  it("starts near the bottom of the start (right) side on phones, in the bottom start corner on wider screens", () => {
    expect(firstPlace(360)).toEqual({ x: 1, y: 0.9 });
    expect(firstPlace(1024)).toEqual({ x: 1, y: 1 });
  });

  it.each(['{"x":0.5,"y":0.2}', '{"x":0,"y":2}', "nonsense", '{"x":1}'])("ignores a saved place that isn't one: %s", (saved) => {
    localStorage.setItem("guide-place", saved);
    expect(loadPlace()).toEqual(firstPlace(window.innerWidth));
    localStorage.clear();
  });
});
