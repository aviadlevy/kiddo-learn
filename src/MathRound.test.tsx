import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen, fireEvent, within } from "@testing-library/react";
import { memoryKV } from "../server/testServer";
import { mathAnswer as answer, mathExercise as exercise, numberPad as pad, openDevice, reopenApp, rightMathAnswer as rightAnswer } from "./test/familyApp";

const TOPIC = /חיבור וחיסור עד 10/;

/** A Guest Device on the Math hub, playing Grade `letter`. */
function guestMathHub(letter: string) {
  openDevice(memoryKV(), "/math");
  fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: letter }));
}

const exerciseNumber = () => screen.getByRole("status", { name: "Exercise number" }).textContent;

describe("The Math hub's Topics", () => {
  afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

  it("Grade 2 plays Grade 1's Topics; Grades 4 and 6 play Grade 4's", async () => {
    guestMathHub("ב׳");
    expect(await screen.findByRole("link", { name: TOPIC })).toBeTruthy();
    for (const letter of ["ד׳", "ו׳"]) {
      fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: letter }));
      expect((await screen.findByRole("status", { name: "Grade" })).textContent).toBe(`כיתה ${letter}`);
      expect(await screen.findByRole("link", { name: /חילוק עם שארית/ })).toBeTruthy();
      expect(screen.queryByRole("link", { name: TOPIC })).toBeNull();
      expect(screen.getByRole("link", { name: /השוואת שברים/ })).toBeTruthy();
    }
  });

  it("a Topic outside the playing Grade's Topics goes back to the hub", async () => {
    guestMathHub("ד׳");
    reopenApp(memoryKV(), "/math/add-subtract-10");
    expect(await screen.findByRole("region", { name: "Math" })).toBeTruthy();
    expect(window.location.pathname).toBe("/math");
  });

  it("word problems come last on the Grade 1 and Grade 4 hubs", async () => {
    guestMathHub("א׳");
    await screen.findByRole("link", { name: /בעיות מילוליות/ });
    const lastTopic = () => screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/math/")).pop()!;
    expect(lastTopic().textContent).toContain("בעיות מילוליות");
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "כיתה" })).getByRole("radio", { name: "ד׳" }));
    expect((await screen.findByRole("status", { name: "Grade" })).textContent).toBe("כיתה ד׳");
    expect(lastTopic().textContent).toContain("בעיות מילוליות");
  });
});

describe("A word-problem round", () => {
  afterEach(() => { cleanup(); localStorage.clear(); });

  it("shows each Hebrew story right to left and plays a whole round", async () => {
    guestMathHub("ד׳");
    fireEvent.click(await screen.findByRole("link", { name: /בעיות מילוליות/ }));

    for (let i = 1; i <= 10; i++) {
      expect(exerciseNumber()).toBe(`${i} / 10`);
      expect(exercise().getAttribute("dir")).toBe("rtl");
      expect(exercise().textContent).toMatch(/^[א-ת].*\d.*\?$/);
      // Every answer is at least 1, so 0 is wrong: two misses reveal the answer.
      answer(0);
      answer(0);
      expect(Number(within(pad()).getByRole("status", { name: "Answer" }).textContent)).toBeGreaterThan(0);
      fireEvent.click(screen.getByRole("button", { name: /הבא/ }));
    }
    expect(screen.getByRole("status", { name: "Round summary" }).textContent).toContain("0 / 10");
  });
});

describe("A Math round", () => {
  afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });

  it("plays 10 Exercises on the number pad, with a retry and a two-miss reveal, then a star summary", async () => {
    guestMathHub("א׳");
    fireEvent.click(await screen.findByRole("link", { name: TOPIC }));

    // Exercises are LTR inside the RTL page, answered on the pad, never the system keyboard.
    expect(exercise().getAttribute("dir")).toBe("ltr");
    expect(screen.queryAllByRole("textbox")).toEqual([]);

    // A wrong try says so and allows a retry on the same Exercise; a right one flashes ✓.
    expect(exerciseNumber()).toBe("1 / 10");
    expect(screen.queryByRole("status", { name: "Wrong answer" })).toBeNull();
    answer(rightAnswer() + 1);
    expect(exerciseNumber()).toBe("1 / 10");
    expect(screen.getByRole("status", { name: "Wrong answer" }).textContent).toContain("נסו שוב");
    expect(screen.queryByRole("status", { name: "Right answer" })).toBeNull();
    answer(rightAnswer());
    expect(exerciseNumber()).toBe("2 / 10");
    expect(screen.getByRole("status", { name: "Right answer" }).textContent).toContain("כל הכבוד");
    expect(screen.queryByRole("status", { name: "Wrong answer" })).toBeNull();
    // Once faded, the ✓ is gone, not left invisible on the page.
    // jsdom has no AnimationEvent, so React listens for the prefixed name there; browsers send "animationend".
    fireEvent(screen.getByRole("status", { name: "Right answer" }), new Event("webkitAnimationEnd", { bubbles: true }));
    expect(screen.queryByRole("status", { name: "Right answer" })).toBeNull();

    // Two wrong tries show the right answer, then the round moves on.
    const right = rightAnswer();
    answer(right + 1);
    answer(right + 2);
    expect(screen.getByText("התשובה הנכונה:")).toBeTruthy();
    expect(within(pad()).getByRole("status", { name: "Answer" }).textContent).toBe(String(right));
    fireEvent.click(screen.getByRole("button", { name: /הבא/ }));
    expect(exerciseNumber()).toBe("3 / 10");

    for (let i = 3; i <= 10; i++) answer(rightAnswer());
    // The last right answer flashes ✓ over the summary too.
    expect(screen.getByRole("status", { name: "Right answer" })).toBeTruthy();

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

  it("compares two numbers with the < = > buttons, with the same retry and reveal", async () => {
    guestMathHub("א׳");
    fireEvent.click(await screen.findByRole("link", { name: /השוואת מספרים עד 20/ }));

    const signs = () => screen.getByRole("group", { name: "Compare" });
    const rightSign = () => {
      const [a, b] = exercise().textContent!.split(" ◯ ").map(Number);
      return a < b ? "<" : a > b ? ">" : "=";
    };
    const wrongSign = (n = 0) => ["<", "=", ">"].filter((s) => s !== rightSign())[n];
    const press = (sign: string) => fireEvent.click(within(signs()).getByRole("button", { name: sign }));
    expect(screen.queryByRole("group", { name: "Number pad" })).toBeNull();

    press(wrongSign());
    expect(exerciseNumber()).toBe("1 / 10");
    press(rightSign());
    expect(exerciseNumber()).toBe("2 / 10");

    const right = rightSign();
    press(wrongSign(0));
    press(wrongSign(1));
    expect(within(signs()).getByRole("status", { name: "Answer" }).textContent).toBe(right);
    for (const button of within(signs()).getAllByRole("button")) expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /הבא/ }));

    for (let i = 3; i <= 10; i++) press(rightSign());
    expect(screen.getByRole("status", { name: "Round summary" }).textContent).toContain("8 / 10");
  });

  it("divides with remainder in two boxes, מנה and שארית, with the same retry and reveal", async () => {
    guestMathHub("ד׳");
    fireEvent.click(await screen.findByRole("link", { name: /חילוק עם שארית/ }));

    const boxes = () => screen.getByRole("group", { name: "Quotient and remainder" });
    const box = (name: string) => within(boxes()).getByRole("button", { name });
    const rightPair = () => {
      const [, a, d] = exercise().textContent!.match(/^(\d+) : (\d+) = \?$/)!.map(Number);
      return [Math.floor(a / d), a % d];
    };
    /** Types the quotient into מנה and the remainder into שארית, then checks. */
    const answerPair = ([quotient, remainder]: number[]) => {
      for (const [name, n] of [["מנה", quotient], ["שארית", remainder]] as const) {
        fireEvent.click(box(name));
        for (const digit of String(n)) fireEvent.click(within(boxes()).getByRole("button", { name: digit }));
      }
      fireEvent.click(within(boxes()).getByRole("button", { name: "בדיקה" }));
    };

    // A right quotient with a wrong remainder is wrong, and allows a retry.
    const [q, r] = rightPair();
    answerPair([q, r + 1]);
    expect(exerciseNumber()).toBe("1 / 10");
    answerPair([q, r]);
    expect(exerciseNumber()).toBe("2 / 10");

    const right = rightPair();
    answerPair([right[0] + 1, right[1]]);
    answerPair([right[0] + 2, right[1]]);
    expect(screen.getByText("התשובה הנכונה:")).toBeTruthy();
    expect([box("מנה").textContent, box("שארית").textContent]).toEqual(right.map(String));
    expect((within(boxes()).getByRole("button", { name: "1" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /הבא/ }));

    for (let i = 3; i <= 10; i++) answerPair(rightPair());
    expect(screen.getByRole("status", { name: "Round summary" }).textContent).toContain("8 / 10");
  });

  it("answers a fraction on the stacked input, accepting an equal fraction (2/4 for 1/2)", async () => {
    // Every draw at 0 makes "what part is shaded?" show half of a strip of 2.
    vi.spyOn(Math, "random").mockReturnValue(0);
    guestMathHub("ד׳");
    fireEvent.click(await screen.findByRole("link", { name: /איזה חלק צבוע/ }));
    expect(within(exercise()).getByRole("img").getAttribute("aria-label")).toBe("1 מתוך 2 חלקים צבועים");

    const input = () => screen.getByRole("group", { name: "Fraction" });
    const box = (name: string) => within(input()).getByRole("button", { name });
    const fraction = (numerator: number, denominator: number) => {
      fireEvent.click(box("מונה"));
      for (const digit of String(numerator)) fireEvent.click(within(input()).getByRole("button", { name: digit }));
      fireEvent.click(box("מכנה"));
      for (const digit of String(denominator)) fireEvent.click(within(input()).getByRole("button", { name: digit }));
      fireEvent.click(within(input()).getByRole("button", { name: "בדיקה" }));
    };

    fraction(2, 3);
    expect(exerciseNumber()).toBe("1 / 10");
    fraction(2, 4);
    expect(exerciseNumber()).toBe("2 / 10");

    // Two misses reveal the right fraction.
    fraction(1, 3);
    fraction(3, 4);
    expect([box("מונה").textContent, box("מכנה").textContent]).toEqual(["1", "2"]);
  });
});
