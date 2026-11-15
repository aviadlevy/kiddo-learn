import { describe, it, expect, afterEach } from "vitest";
import { cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { mathAnswer as answer, mathExercise as exercise, numberPad as pad, openDevice, rightMathAnswer as rightAnswer } from "./test/familyApp";

const TOPIC = /חיבור וחיסור עד 10/;

/** A Guest Device on the Math hub, playing Grade `letter`. */
function guestMathHub(letter: string) {
  openDevice(memoryKV(), "/math");
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: letter }));
}

const exerciseNumber = () => screen.getByRole("status", { name: "Exercise number" }).textContent;

describe("The Math hub's Topics", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("Grade 2 plays Grade 1's Topics; Grade 4 has no Topics yet and shows no cards", async () => {
    guestMathHub("ב׳");
    expect(await screen.findByRole("link", { name: TOPIC })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: "ד׳" }));
    expect((await screen.findByRole("status", { name: "Grade" })).textContent).toBe("כיתה ד׳");
    expect(screen.queryByRole("link", { name: TOPIC })).toBeNull();
  });
});

describe("A Math round", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("plays 10 Exercises on the number pad, with a retry and a two-miss reveal, then a star summary", async () => {
    guestMathHub("א׳");
    fireEvent.click(await screen.findByRole("link", { name: TOPIC }));

    // Exercises are LTR inside the RTL page, answered on the pad, never the system keyboard.
    expect(exercise().getAttribute("dir")).toBe("ltr");
    expect(screen.queryAllByRole("textbox")).toEqual([]);

    // A wrong try allows a retry on the same Exercise.
    expect(exerciseNumber()).toBe("1 / 10");
    answer(rightAnswer() + 1);
    expect(exerciseNumber()).toBe("1 / 10");
    answer(rightAnswer());
    expect(exerciseNumber()).toBe("2 / 10");

    // Two wrong tries show the right answer, then the round moves on.
    const right = rightAnswer();
    answer(right + 1);
    answer(right + 2);
    expect(screen.getByText("התשובה הנכונה:")).toBeTruthy();
    expect(within(pad()).getByRole("status", { name: "Answer" }).textContent).toBe(String(right));
    fireEvent.click(screen.getByRole("button", { name: /הבא/ }));
    expect(exerciseNumber()).toBe("3 / 10");

    for (let i = 3; i <= 10; i++) answer(rightAnswer());

    // Both Exercises missed at first count as wrong.
    const summary = screen.getByRole("status", { name: "Round summary" });
    expect(summary.textContent).toContain("8 / 10");
    expect(summary.textContent).toContain("⭐");

    fireEvent.click(screen.getByRole("button", { name: /שוב/ }));
    expect(exerciseNumber()).toBe("1 / 10");
    for (let i = 1; i <= 10; i++) answer(rightAnswer());
    expect(screen.getByRole("status", { name: "Round summary" }).textContent).toContain("10 / 10");

    fireEvent.click(screen.getByRole("link", { name: /חזרה לחשבון/ }));
    expect(await screen.findByRole("link", { name: TOPIC })).toBeTruthy();
  });
});
