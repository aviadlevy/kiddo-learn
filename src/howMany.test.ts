import { describe, it, expect } from "vitest";
import { howMany } from "@/lib/howMany";

describe("howMany", () => {
  it("says one with its own form, and other counts with the number first", () => {
    expect(howMany(1, "סיבוב אחד", "סיבובים")).toBe("סיבוב אחד");
    expect(howMany(2, "סיבוב אחד", "סיבובים")).toBe("2 סיבובים");
    expect(howMany(0, "סיבוב אחד", "סיבובים")).toBe("0 סיבובים");
  });
});
