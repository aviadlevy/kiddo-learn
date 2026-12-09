import { describe, it, expect, afterEach, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import SpellingRound from "./SpellingRound";

// The round brings its result into view when a Word is done (setup stubs it for jsdom).
const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");

const BLUE = { english: "Blue", hebrew: "כחול", emoji: "🔵", category: "Colors" };

const slots = () => within(screen.getByRole("group", { name: "תשובה" })).getAllByRole("button");
const tile = (letter: string) => within(screen.getByRole("group", { name: "אותיות" })).getByRole("button", { name: letter });

describe("A Spelling round with help (Easy)", () => {
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("puts a tap made while a wrong letter shows into that letter's slot, never counting the right letter wrong", () => {
    vi.useFakeTimers();
    const onWrongLetter = vi.fn();
    const onComplete = vi.fn();
    render(<SpellingRound word={BLUE} help onWrongLetter={onWrongLetter} onComplete={onComplete} nextLabel="next" onNext={() => {}} />);

    fireEvent.click(tile("L"));
    expect(slots()[0].textContent).toBe("L");
    // The fast tap, inside the 600ms the wrong L still shows: B takes L's slot, and L's tile is free again.
    fireEvent.click(tile("B"));
    expect(slots().map((s) => s.textContent)).toEqual(["B", "_", "_", "_"]);
    expect((tile("L") as HTMLButtonElement).disabled).toBe(false);
    // The cancelled take-back doesn't clear B later.
    act(() => { vi.advanceTimersByTime(600); });
    expect(slots().map((s) => s.textContent)).toEqual(["B", "_", "_", "_"]);

    for (const letter of "LUE") fireEvent.click(tile(letter));
    expect(slots().map((s) => s.textContent)).toEqual(["B", "L", "U", "E"]);
    expect(onWrongLetter).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith(true, false);
  });

  it("names each empty slot by its place, for screen readers", () => {
    render(<SpellingRound word={BLUE} help onComplete={() => {}} nextLabel="next" onNext={() => {}} />);
    expect(slots().map((s) => s.getAttribute("aria-label"))).toEqual([1, 2, 3, 4].map((n) => `אות ${n} מתוך 4, ריקה`));
    fireEvent.click(tile("B"));
    const answer = within(screen.getByRole("group", { name: "תשובה" }));
    expect(answer.getByRole("button", { name: "B" })).toBe(slots()[0]);
    expect(answer.getByRole("button", { name: "אות 2 מתוך 4, ריקה" })).toBe(slots()[1]);
  });

  it("counts a phrase's slots over its letters only", () => {
    render(<SpellingRound word={{ english: "Ice cream", hebrew: "גלידה", emoji: "🍦", category: "Food" }} help onComplete={() => {}} nextLabel="next" onNext={() => {}} />);
    expect(slots()[3].getAttribute("aria-label")).toBe("אות 4 מתוך 8, ריקה");
  });

  it("keeps each word of a phrase together, so the gap between words never lands mid-row", () => {
    render(<SpellingRound word={{ english: "Ice cream", hebrew: "גלידה", emoji: "🍦", category: "Food" }} help onComplete={() => {}} nextLabel="next" onNext={() => {}} />);
    const answer = screen.getByRole("group", { name: "תשובה" });
    expect([...answer.children].map((word) => word.querySelectorAll("button").length)).toEqual([3, 5]);
  });

  it("starts each Word at the top of the page, so its Clue isn't left above the fold", () => {
    // Newer Chrome's scrollTo returns a Promise: leaving the round must not take it for a cleanup.
    const scrollTo = vi.spyOn(window, "scrollTo").mockReturnValue(Promise.resolve() as never);
    const { unmount } = render(<SpellingRound word={BLUE} help onComplete={() => {}} nextLabel="next" onNext={() => {}} />);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
    unmount();
    scrollTo.mockRestore();
  });

  it("brings the result and its next button into view when the Word is done", () => {
    scrollIntoView.mockClear();
    render(<SpellingRound word={BLUE} help onComplete={() => {}} nextLabel="next" onNext={() => {}} />);
    for (const letter of "BLUE") fireEvent.click(tile(letter));
    expect(screen.getByRole("button", { name: "next" })).toBeTruthy();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
  });

  it("takes a wrong letter back at once when it is tapped, and its take-back doesn't clear what comes next", () => {
    vi.useFakeTimers();
    render(<SpellingRound word={BLUE} help onComplete={() => {}} nextLabel="next" onNext={() => {}} />);
    fireEvent.click(tile("U"));
    fireEvent.click(slots()[0]);
    expect(slots()[0].textContent).toBe("_");
    fireEvent.click(tile("B"));
    act(() => { vi.advanceTimersByTime(600); });
    expect(slots()[0].textContent).toBe("B");
  });
});
