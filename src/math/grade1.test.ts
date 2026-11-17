import { describe, it, expect } from "vitest";
import { topicById, topicsForGrade } from "./catalogue";
import { isCorrect } from "./exercise";
import { draw } from "@/test/seededRandom";

const drawOf = (id: string) => draw(topicById(id)!.generate);
/** The numbers in an Exercise's `show`, in order. */
const numbers = (show: string) => (show.match(/\d+/g) ?? []).map(Number);
const inRange = (n: number, min: number, max: number) => n >= min && n <= max;
/** `a op b = ?` as [a, op, b]. */
function sum(show: string): [number, string, number] {
  const [, a, op, b] = show.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
  return [Number(a), op, Number(b)];
}
const value = (a: number, op: string, b: number) => (op === "+" ? a + b : a - b);

describe("Grade 1's Topics", () => {
  it("are listed in school-year order", () => {
    expect(topicsForGrade(1).map((t) => t.id)).toEqual([
      "counting-20", "compare-20", "before-after-20", "add-subtract-10", "splits-10", "missing-number-10",
      "add-subtract-20", "missing-number-20", "whole-tens", "compare-100", "before-after-100", "crossing-ten", "sequences", "what-time", "set-clock", "match-clock", "word-problems-grade1",
    ]);
  });
});

describe("Counting to 20", () => {
  it("shows as many emoji as the answer, 1 to 20", () => {
    for (const e of drawOf("counting-20")) {
      expect(e.kind).toBe("number");
      expect(inRange(e.answer as number, 1, 20)).toBe(true);
      expect(Array.from(e.show.replace(/[\s\u2060]/g, "")).length).toBe(e.answer);
    }
  });

  it("joins each group of up to five so it can't break across lines, breaking only between groups", () => {
    for (const e of drawOf("counting-20")) {
      const groups = e.show.split(" ");
      for (const group of groups) expect(group).toMatch(/^(\p{Extended_Pictographic})(\u2060\1){0,4}$/u);
      expect(groups.length).toBe(Math.ceil((e.answer as number) / 5));
    }
  });
});

describe.each([
  { id: "compare-20", max: 20 },
  { id: "compare-100", max: 100 },
])("Compare numbers ($id)", ({ id, max }) => {
  const exercises = drawOf(id);

  it(`answers each pair with its sign, both in 0-${max}, drawing all three signs and numbers near the top`, () => {
    for (const e of exercises) {
      const [a, b] = numbers(e.show);
      expect(e.show).toBe(`${a} ◯ ${b}`);
      expect(e.answer).toBe(a < b ? "<" : a > b ? ">" : "=");
      for (const n of [a, b]) expect(inRange(n, 0, max)).toBe(true);
    }
    expect(new Set(exercises.map((e) => e.answer))).toEqual(new Set(["<", "=", ">"]));
    expect(exercises.some((e) => numbers(e.show).some((n) => n > max / 2))).toBe(true);
  });

  it("checks a sign", () => {
    const e = exercises.find((x) => x.answer === "<")!;
    expect(isCorrect(e, "<")).toBe(true);
    expect(isCorrect(e, ">")).toBe(false);
    expect(isCorrect(e, "=")).toBe(false);
  });
});

describe.each([
  { id: "before-after-20", max: 20 },
  { id: "before-after-100", max: 100 },
])("Before, after, between ($id)", ({ id, max }) => {
  it(`asks the number before, after or between, all within 0-${max}, reaching near the top`, () => {
    const shapes = new Set<string>();
    const exercises = drawOf(id);
    expect(exercises.some((e) => (e.answer as number) > max / 2)).toBe(true);
    for (const e of exercises) {
      const [n, m] = numbers(e.show);
      if (/^\d+, \?$/.test(e.show)) { shapes.add("after"); expect(e.answer).toBe(n + 1); }
      else if (/^\?, \d+$/.test(e.show)) { shapes.add("before"); expect(e.answer).toBe(n - 1); }
      else { expect(e.show).toMatch(/^\d+, \?, \d+$/); shapes.add("between"); expect(m).toBe(n + 2); expect(e.answer).toBe(n + 1); }
      for (const x of [...numbers(e.show), e.answer as number]) expect(inRange(x, 0, max)).toBe(true);
    }
    expect(shapes.size).toBe(3);
  });
});

describe("Splits of 10", () => {
  it("asks ? + b = 10", () => {
    for (const e of drawOf("splits-10")) {
      const [b] = numbers(e.show);
      expect(e.show).toBe(`? + ${b} = 10`);
      expect(inRange(b, 0, 10)).toBe(true);
      expect(e.answer).toBe(10 - b);
    }
  });
});

describe.each([
  { id: "missing-number-10", max: 10 },
  { id: "missing-number-20", max: 20 },
])("Missing number ($id)", ({ id, max }) => {
  const exercises = drawOf(id);

  it(`is solvable by its answer, within ${max}, with = on either side`, () => {
    for (const e of exercises) {
      const filled = e.show.replace("?", String(e.answer));
      const [left, right] = filled.split(" = ");
      const evaluate = (side: string) => {
        const m = side.match(/^(\d+)(?: ([+−]) (\d+))?$/)!;
        return m[2] ? value(Number(m[1]), m[2], Number(m[3])) : Number(m[1]);
      };
      expect(evaluate(left)).toBe(evaluate(right));
      expect(e.show.split("?").length).toBe(2);
      for (const n of numbers(filled)) expect(inRange(n, 0, max)).toBe(true);
    }
    expect(exercises.some((e) => numbers(e.show).some((n) => n > max / 2))).toBe(true);
    expect(exercises.some((e) => /^\d+ = /.test(e.show))).toBe(true);
    expect(exercises.some((e) => / = \d+$/.test(e.show))).toBe(true);
  });
});

/** Whether `a op b` crosses ten: the units overflow on +, or borrow on −. */
const crossesTen = (a: number, op: string, b: number) => (op === "+" ? (a % 10) + (b % 10) >= 10 : a % 10 < b % 10);

describe("Add and subtract within 20 without crossing ten", () => {
  it("never crosses ten, operands and answers in 0-20", () => {
    for (const e of drawOf("add-subtract-20")) {
      const [a, op, b] = sum(e.show);
      expect(crossesTen(a, op, b)).toBe(false);
      expect(e.answer).toBe(value(a, op, b));
      for (const n of [a, b, e.answer as number]) expect(inRange(n, 0, 20)).toBe(true);
    }
  });
});

describe("Add and subtract within 20 crossing ten", () => {
  const exercises = drawOf("crossing-ten");

  it("always crosses ten, operands and answers in 0-20, with both + and −", () => {
    for (const e of exercises) {
      const [a, op, b] = sum(e.show);
      expect(crossesTen(a, op, b)).toBe(true);
      expect(e.answer).toBe(value(a, op, b));
      for (const n of [a, b, e.answer as number]) expect(inRange(n, 0, 20)).toBe(true);
    }
    expect(new Set(exercises.map((e) => sum(e.show)[1]))).toEqual(new Set(["+", "−"]));
  });
});

describe("Whole tens within 100", () => {
  it("adds and subtracts whole tens, answers in 0-100", () => {
    for (const e of drawOf("whole-tens")) {
      const [a, op, b] = sum(e.show);
      expect(e.answer).toBe(value(a, op, b));
      for (const n of [a, b, e.answer as number]) {
        expect(n % 10).toBe(0);
        expect(inRange(n, 0, 100)).toBe(true);
      }
    }
  });
});

describe.each(["add-subtract-10", "whole-tens"])("Subtraction in %s", (id) => {
  it("never takes a number from itself, so no answer is 0", () => {
    for (const e of drawOf(id)) expect(e.answer).not.toBe(0);
  });
});

describe("Number sequences", () => {
  const exercises = drawOf("sequences");

  it("have one blank, a step of 1, 2, 5 or 10 going up, and stay within 0-100", () => {
    const steps = new Set<number>();
    for (const e of exercises) {
      const terms = e.show.split(", ");
      expect(terms.filter((t) => t === "?").length).toBe(1);
      const full = terms.map((t) => (t === "?" ? (e.answer as number) : Number(t)));
      const step = full[1] - full[0];
      expect([1, 2, 5, 10]).toContain(step);
      full.forEach((t, i) => { expect(t).toBe(full[0] + i * step); expect(inRange(t, 0, 100)).toBe(true); });
      steps.add(step);
    }
    expect(steps).toEqual(new Set([1, 2, 5, 10]));
  });
});
