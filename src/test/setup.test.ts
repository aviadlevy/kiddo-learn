import { describe, expect, it } from "vitest";

describe("the test setup's fast `labels`", () => {
  it("finds the label around a control and every label pointing at its id, in document order, and only those", () => {
    document.body.innerHTML = `
      <label id="before" for="name">Before</label>
      <label id="around">Around <input id="name" /></label>
      <label id="other" for="elsewhere">Other</label>
      <label id="after" for="name">After</label>
      <label id="wrapsButPoints" for="elsewhere"><input id="inside" /></label>
      <input id="elsewhere" />
      <input type="hidden" id="hidden" />`;
    const ids = (id: string) => [...(document.getElementById(id) as HTMLInputElement).labels!].map((label) => label.id);
    expect(ids("name")).toEqual(["before", "around", "after"]);
    expect(ids("elsewhere")).toEqual(["other", "wrapsButPoints"]);
    expect(ids("inside")).toEqual([]);
    expect((document.getElementById("hidden") as HTMLInputElement).labels).toBeNull();
  });
});
