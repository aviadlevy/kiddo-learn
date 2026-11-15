import { describe, it, expect } from "vitest";
import { topicById, topicsForGrade } from "./catalogue";
import { isCorrect, type ComparisonExercise, type NumberExercise, type QuotientRemainderExercise } from "./exercise";
import { draw } from "@/test/seededRandom";
import { GRADES } from "@/family/rules";

const drawOf = (id: string) => draw(topicById(id)!.generate);
const drawNumbers = (id: string) => drawOf(id) as NumberExercise[];
/** A number as shown, thousands separators and all: "1,257,324" → 1257324. */
const parse = (s: string) => Number(s.replace(/,/g, ""));
/** `a op b = ?` as [a, op, b], with numbers as shown. */
function binary(show: string): [number, string, number] {
  const [, a, op, b] = show.match(/^([\d,]+) ([+−×:]) ([\d,]+) = \?$/)!;
  return [parse(a), op, parse(b)];
}
const apply = (a: number, op: string, b: number) =>
  op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : a / b;
/** Whether every number in `show` of 1,000 or more has its thousands separators. */
const separated = (show: string) => (show.match(/[\d,]+/g) ?? []).every((n) => n === parse(n).toLocaleString("en-US"));

describe("The catalogue", () => {
  it("every Grade 1-6 has Topics", () => {
    for (const grade of GRADES) expect(topicsForGrade(grade).length).toBeGreaterThan(0);
  });
});

describe("Times table", () => {
  const exercises = drawNumbers("times-table");

  it("multiplies to 10×10 and divides back with a whole answer, written with × and :", () => {
    const ops = new Set<string>();
    for (const e of exercises) {
      const [a, op, b] = binary(e.show);
      ops.add(op);
      expect(e.answer).toBe(apply(a, op, b));
      expect(Number.isInteger(e.answer)).toBe(true);
      if (op === "×") for (const n of [a, b]) expect(n >= 1 && n <= 10).toBe(true);
      else for (const n of [b, e.answer]) expect(n >= 1 && n <= 10).toBe(true);
    }
    expect(ops).toEqual(new Set(["×", ":"]));
  });
});

describe("× and ÷ with 10, 100, 1000 and whole tens and hundreds", () => {
  const exercises = drawNumbers("tens-hundreds");

  it("has a whole-ten or whole-hundred factor or divisor, a whole answer up to a million, and separators", () => {
    const shapes = new Set<string>();
    for (const e of exercises) {
      const [a, op, b] = binary(e.show);
      expect(e.answer).toBe(apply(a, op, b));
      expect(Number.isInteger(e.answer)).toBe(true);
      expect(Math.max(a, b, e.answer)).toBeLessThanOrEqual(1_000_000);
      const round = op === "×" ? [a, b] : [b, e.answer];
      expect(round.some((n) => n >= 10 && /^\d0+$/.test(String(n)))).toBe(true);
      expect(separated(e.show)).toBe(true);
      shapes.add(op + ([10, 100, 1000].includes(b) ? "power" : "mental"));
    }
    expect(shapes).toEqual(new Set(["×power", ":power", "×mental", ":mental"]));
    expect(exercises.some((e) => e.show.includes(","))).toBe(true);
  });
});

describe("Add and subtract within 1,000", () => {
  const exercises = drawNumbers("add-subtract-1000");

  it("keeps operands and answers in 0-1,000, never negative, with a 3-digit number and both + and −", () => {
    for (const e of exercises) {
      const [a, op, b] = binary(e.show);
      expect(e.answer).toBe(apply(a, op, b));
      for (const n of [a, b, e.answer]) expect(n >= 0 && n <= 1000).toBe(true);
      expect(Math.max(a, b, e.answer)).toBeGreaterThanOrEqual(100);
      expect(separated(e.show)).toBe(true);
    }
    expect(new Set(exercises.map((e) => binary(e.show)[1]))).toEqual(new Set(["+", "−"]));
  });
});

describe("× by a 1-digit or 2-digit number", () => {
  const exercises = drawNumbers("multiply");

  it("multiplies a multi-digit number by a 1- or 2-digit one, product ≤ 1,000", () => {
    const factorDigits = new Set<number>();
    for (const e of exercises) {
      const [a, op, b] = binary(e.show);
      expect(op).toBe("×");
      expect(e.answer).toBe(a * b);
      expect(e.answer).toBeLessThanOrEqual(1000);
      expect(a).toBeGreaterThanOrEqual(10);
      expect(b >= 2 && b <= 99).toBe(true);
      factorDigits.add(String(b).length);
    }
    expect(factorDigits).toEqual(new Set([1, 2]));
  });
});

describe("Division with remainder", () => {
  const exercises = drawOf("division-remainder") as QuotientRemainderExercise[];

  it("divides a dividend ≤ 100 by 2-9, the remainder smaller than the divisor", () => {
    for (const e of exercises) {
      expect(e.kind).toBe("quotient-remainder");
      const [a, op, d] = binary(e.show);
      expect(op).toBe(":");
      expect(a <= 100 && a >= d).toBe(true);
      expect(d >= 2 && d <= 9).toBe(true);
      const { quotient, remainder } = e.answer;
      expect(quotient * d + remainder).toBe(a);
      expect(remainder >= 0 && remainder < d).toBe(true);
    }
    expect(exercises.some((e) => e.answer.remainder > 0)).toBe(true);
  });

  it("is right only with both the quotient and the remainder", () => {
    const e: QuotientRemainderExercise = { kind: "quotient-remainder", show: "47 : 5 = ?", spoken: "", answer: { quotient: 9, remainder: 2 } };
    expect(isCorrect(e, { quotient: 9, remainder: 2 })).toBe(true);
    expect(isCorrect(e, { quotient: 9, remainder: 3 })).toBe(false);
    expect(isCorrect(e, { quotient: 2, remainder: 9 })).toBe(false);
  });
});

/** The value of an Exercise's expression as JavaScript reads it, whose precedence is the school's. */
const evaluate = (expression: string) =>
  Function(`return ${expression.replace(/,/g, "").replace(/×/g, "*").replace(/:/g, "/").replace(/−/g, "-")}`)() as number;

describe("Order of operations", () => {
  const exercises = drawNumbers("order-of-operations");

  it("has a whole, non-negative answer, small operands, exact divisions, and both bracket and no-bracket shapes", () => {
    for (const e of exercises) {
      const expression = e.show.replace(/ = \?$/, "");
      expect(e.answer).toBe(evaluate(expression));
      expect(Number.isInteger(e.answer) && e.answer >= 0).toBe(true);
      for (const n of expression.match(/\d+/g)!.map(Number)) expect(n).toBeLessThanOrEqual(100);
      for (const [, left, divisor] of expression.matchAll(/(\d+|\([^)]*\)) : (\d+)/g)) expect(evaluate(left) % Number(divisor)).toBe(0);
      expect(expression).toMatch(/[+−]/);
      expect(expression).toMatch(/[×:]/);
    }
    expect(new Set(exercises.map((e) => e.show.includes("(")))).toEqual(new Set([true, false]));
  });
});

describe("Place value", () => {
  const exercises = drawNumbers("place-value");

  it("asks the value of a digit that shows once in a number up to 999,999, separated, and says it in Hebrew", () => {
    const places = new Set<number>();
    for (const e of exercises) {
      const digit = e.prompt!.match(/^מה ערך הספרה (\d)\?$/)![1];
      const n = parse(e.show);
      expect(e.show).toMatch(/^[\d,]+$/);
      expect(separated(e.show)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(1_000);
      expect(n).toBeLessThan(1_000_000);
      const digits = String(n);
      expect(digits.split(digit)).toHaveLength(2);
      const place = 10 ** (digits.length - 1 - digits.indexOf(digit));
      places.add(place);
      expect(e.answer).toBe(Number(digit) * place);
      expect(e.spoken).toBe(`מה ערך הספרה ${digit} במספר ${n}?`);
    }
    expect(places).toEqual(new Set([1, 10, 100, 1_000, 10_000, 100_000]));
  });
});

describe("Place value and compare to a million", () => {
  const exercises = drawOf("big-numbers") as ComparisonExercise[];

  it("compares numbers up to 999,999, also in expanded form, with separators and all three signs", () => {
    for (const e of exercises) {
      const [left, right] = e.show.split(" ◯ ").map(evaluate);
      expect(e.answer).toBe(left < right ? "<" : left > right ? ">" : "=");
      for (const n of e.show.match(/[\d,]+/g)!.map(parse)) expect(n).toBeLessThan(1_000_000);
      expect(separated(e.show)).toBe(true);
    }
    expect(new Set(exercises.map((e) => e.answer))).toEqual(new Set(["<", "=", ">"]));
    expect(exercises.some((e) => e.show.includes(" + "))).toBe(true);
    expect(exercises.some((e) => /^[\d,]+ ◯ [\d,]+$/.test(e.show))).toBe(true);
  });
});

describe("Rounding", () => {
  const exercises = drawNumbers("rounding");
  const PLACES: Record<string, number> = { "עגלו לעשרות": 10, "עגלו למאות": 100, "עגלו לאלפים": 1000 };

  it("rounds to the nearest 10, 100 or 1000, halfway up, as told in the prompt", () => {
    const places = new Set<number>();
    let halfways = 0;
    for (const e of exercises) {
      const place = PLACES[e.prompt!];
      places.add(place);
      const n = parse(e.show.match(/^([\d,]+) ≈ \?$/)![1]);
      expect(separated(e.show)).toBe(true);
      expect(e.answer % place).toBe(0);
      expect(Math.abs(e.answer - n)).toBeLessThanOrEqual(place / 2);
      if (n % place === place / 2) { halfways++; expect(e.answer).toBe(n + place / 2); }
    }
    expect(places).toEqual(new Set([10, 100, 1000]));
    expect(halfways).toBeGreaterThan(10);
  });
});

describe("Grade 4's whole-number Topics", () => {
  it("come first, in school-year order", () => {
    expect(topicsForGrade(4).slice(0, 9).map((t) => t.id)).toEqual([
      "times-table", "tens-hundreds", "add-subtract-1000", "multiply",
      "division-remainder", "order-of-operations", "place-value", "big-numbers", "rounding",
    ]);
  });

  it("write division with : and never ÷", () => {
    for (const topic of topicsForGrade(4)) for (const e of draw(topic.generate, 50)) expect(e.show).not.toContain("÷");
  });
});
