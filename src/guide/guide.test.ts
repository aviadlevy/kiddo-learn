import { describe, expect, it } from "vitest";
import { LINES, greetingPrefix, screenLineId } from "./lines";
import { MOTION } from "./style";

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

describe("Pandi's motion", () => {
  it.each(Object.entries(MOTION))("%s stands still under reduced motion", (_, classes) => {
    expect(classes).toContain("motion-reduce:animate-none");
  });
});
