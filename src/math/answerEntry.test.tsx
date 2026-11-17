import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import NumberPad from "./NumberPad";
import QuotientRemainderPad from "./QuotientRemainderPad";
import FractionInput from "./FractionInput";
import { isCorrect, type FractionExercise } from "./exercise";

/** Keys typed on a physical keyboard with nothing focused. */
const type = (...keys: string[]) => { for (const key of keys) fireEvent.keyDown(document.body, { key }); };
const answer = () => screen.getByRole("status", { name: "Answer" }).textContent;
const isActive = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed") === "true";

afterEach(cleanup);

describe("The number pad", () => {
  it("takes digits, Backspace and Enter from a keyboard, showing thousands separators as the Exercise does", () => {
    const onAnswer = vi.fn();
    render(<NumberPad onAnswer={onAnswer} />);
    type("8", "2", "9", "0", "0", "7");
    expect(answer()).toBe("829,007");
    type("Backspace", "Enter");
    expect(onAnswer).toHaveBeenCalledWith(82900);
  });

  it("ignores Enter with nothing typed, and keys with Ctrl or ⌘", () => {
    const onAnswer = vi.fn();
    render(<NumberPad onAnswer={onAnswer} />);
    type("Enter");
    fireEvent.keyDown(document.body, { key: "5", ctrlKey: true });
    expect(answer()).toBe("");
    expect(onAnswer).not.toHaveBeenCalled();
  });

  it("types digits with a button elsewhere focused (🔊), but leaves Enter there to that button", () => {
    const onAnswer = vi.fn();
    render(<><button type="button">🔊</button><NumberPad onAnswer={onAnswer} /></>);
    const replay = screen.getByRole("button", { name: "🔊" });
    fireEvent.keyDown(replay, { key: "7" });
    expect(answer()).toBe("7");
    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    replay.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(false);
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("button", { name: "7" }), { key: "Enter" });
    expect(onAnswer).toHaveBeenCalledWith(7);
  });

  it("ignores a held key's repeats", () => {
    render(<NumberPad onAnswer={vi.fn()} />);
    type("4");
    fireEvent.keyDown(document.body, { key: "4", repeat: true });
    expect(answer()).toBe("4");
  });

  it("shows a revealed answer with separators and takes no keys", () => {
    const onAnswer = vi.fn();
    render(<NumberPad onAnswer={onAnswer} shown={82900} />);
    expect(answer()).toBe("82,900");
    type("1", "Enter");
    expect(answer()).toBe("82,900");
    expect(onAnswer).not.toHaveBeenCalled();
  });
});

describe("Quotient and remainder", () => {
  it("reads מנה then שארית right to left, and ✓ after the quotient moves to the remainder", () => {
    const onAnswer = vi.fn();
    render(<QuotientRemainderPad onAnswer={onAnswer} />);
    expect(screen.getByRole("button", { name: "מנה" }).closest("[dir]")!.getAttribute("dir")).toBe("rtl");
    type("4", "Enter");
    expect(isActive("שארית")).toBe(true);
    expect(onAnswer).not.toHaveBeenCalled();
    type("2");
    fireEvent.click(screen.getByRole("button", { name: "בדיקה" }));
    expect(onAnswer).toHaveBeenCalledWith({ quotient: 4, remainder: 2 });
  });

  it("goes back to an empty מנה when ✓ is pressed with only the remainder in", () => {
    const onAnswer = vi.fn();
    render(<QuotientRemainderPad onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole("button", { name: "שארית" }));
    type("3", "Enter");
    expect(isActive("מנה")).toBe(true);
    expect(onAnswer).not.toHaveBeenCalled();
  });
});

describe("A fraction answer", () => {
  it("moves to the denominator on ✓ after the numerator, then answers", () => {
    const onAnswer = vi.fn();
    render(<FractionInput onAnswer={onAnswer} />);
    type("3", "Enter");
    expect(isActive("מכנה")).toBe(true);
    type("4", "Enter");
    expect(onAnswer).toHaveBeenCalledWith({ numerator: 3, denominator: 4 });
  });

  it("answers a whole number with the denominator left blank: 1 for 9/10 + 1/10, 0 for 1/2 − 1/2", () => {
    const onAnswer = vi.fn();
    render(<FractionInput onAnswer={onAnswer} />);
    type("1", "Enter", "Enter");
    expect(onAnswer).toHaveBeenCalledWith({ numerator: 1, denominator: 1 });
    const sum: FractionExercise = { kind: "fraction", show: "9/10 + 1/10 = ?", spoken: "", answer: { numerator: 10, denominator: 10 } };
    const difference: FractionExercise = { kind: "fraction", show: "1/2 − 1/2 = ?", spoken: "", answer: { numerator: 0, denominator: 2 } };
    expect(isCorrect(sum, { numerator: 1, denominator: 1 })).toBe(true);
    expect(isCorrect(difference, { numerator: 0, denominator: 1 })).toBe(true);
  });
});
