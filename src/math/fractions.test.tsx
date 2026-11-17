import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { topicById, topicsForGrade } from "./catalogue";
import { isCorrect, type ComparisonExercise, type FractionExercise, type NumberExercise } from "./exercise";
import { isReduced, spokenFraction } from "./fraction";
import ExerciseDisplay from "./ExerciseDisplay";
import { draw } from "@/test/seededRandom";

const HEBREW = /[֐-׿]/;
const FRACTION = /(\d+)\/(\d+)/;
/** The fractions written in a `show`, as [numerator, denominator]. */
const fractions = (show: string) => [...show.matchAll(/(\d+)\/(\d+)/g)].map(([, n, d]) => [Number(n), Number(d)]);

describe("Grade 4's fraction Topics", () => {
  it("are on the Grade 4 hub, in this order", () => {
    const ids = topicsForGrade(4).map((t) => t.id);
    const fractionIds = ["fraction-shaded", "fraction-of-quantity", "compare-fractions", "add-subtract-fractions"];
    expect(ids.filter((id) => fractionIds.includes(id))).toEqual(fractionIds);
  });
});

describe("A fraction answer", () => {
  const half: FractionExercise = { kind: "fraction", show: "", spoken: "חצי", answer: { numerator: 1, denominator: 2 } };

  it("accepts any equal fraction and nothing else", () => {
    expect(isCorrect(half, { numerator: 1, denominator: 2 })).toBe(true);
    expect(isCorrect(half, { numerator: 2, denominator: 4 })).toBe(true);
    expect(isCorrect(half, { numerator: 5, denominator: 10 })).toBe(true);
    expect(isCorrect(half, { numerator: 2, denominator: 3 })).toBe(false);
    expect(isCorrect(half, { numerator: 0, denominator: 0 })).toBe(false);
  });
});

describe("Fractions in Hebrew", () => {
  it("says the fraction with the right word and agreement", () => {
    expect(spokenFraction(1, 2)).toBe("חצי");
    expect(spokenFraction(2, 3)).toBe("שני שלישים");
    expect(spokenFraction(3, 4)).toBe("שלושה רבעים");
    expect(spokenFraction(1, 5)).toBe("חמישית");
    expect(spokenFraction(2, 5)).toBe("שתי חמישיות");
    expect(spokenFraction(7, 8)).toBe("שבע שמיניות");
    expect(spokenFraction(10, 10)).toBe("עשר עשיריות");
    expect(spokenFraction(11, 10)).toBe("אחת עשרה עשיריות");
  });
});

describe("What part is shaded?", () => {
  const exercises = draw(topicById("fraction-shaded")!.generate) as FractionExercise[];
  afterEach(cleanup);

  it("answers the shaded part of a shape split into 2-10 equal parts, some but not all shaded", () => {
    for (const e of exercises) {
      const { numerator, denominator } = e.answer;
      expect(e.shaded).toEqual(e.answer);
      expect(denominator >= 2 && denominator <= 10).toBe(true);
      expect(numerator >= 1 && numerator < denominator).toBe(true);
      expect(e.spoken).toMatch(HEBREW);
    }
  });

  it("draws the shape with as many parts and shaded parts as the Exercise", () => {
    const e = exercises[0];
    render(<ExerciseDisplay exercise={e} />);
    const shape = screen.getByRole("img");
    expect(shape.querySelectorAll("rect").length).toBe(e.answer.denominator);
    expect(shape.querySelectorAll("rect[data-shaded]").length).toBe(e.answer.numerator);
  });
});

describe("A fraction of a quantity", () => {
  it("has a whole answer: n/d of a multiple of d, up to 60", () => {
    for (const e of draw(topicById("fraction-of-quantity")!.generate) as NumberExercise[]) {
      const [[n, d]] = fractions(e.show);
      const q = Number(e.show.match(/(\d+) = \?$/)![1]);
      expect(q % d).toBe(0);
      expect(q <= 60 && n < d).toBe(true);
      expect(Number.isInteger(e.answer)).toBe(true);
      expect(e.answer).toBe((q / d) * n);
      expect(e.spoken).toMatch(HEBREW);
    }
  });
});

describe("Compare fractions", () => {
  const exercises = draw(topicById("compare-fractions")!.generate) as ComparisonExercise[];

  it("compares with the same denominator, the same numerator, or against ½ or 1, with the right sign", () => {
    const shapes = new Set<string>();
    for (const e of exercises) {
      const [left, right] = e.show.split(" ◯ ");
      const [[a, b]] = fractions(left);
      const [c, d] = FRACTION.test(right) ? fractions(right)[0] : [Number(right), 1];
      if (right === "1") shapes.add("one");
      else if (c === 1 && d === 2) shapes.add("half");
      else if (b === d) shapes.add("denominator");
      else if (a === c) shapes.add("numerator");
      else throw new Error(`not an allowed comparison: ${e.show}`);
      expect(e.answer).toBe(a * d < c * b ? "<" : a * d > c * b ? ">" : "=");
      expect(e.spoken).toMatch(HEBREW);
    }
    expect(shapes).toEqual(new Set(["one", "half", "denominator", "numerator"]));
    expect(new Set(exercises.map((e) => e.answer))).toEqual(new Set(["<", "=", ">"]));
  });
});

describe.each(["fraction-of-quantity", "compare-fractions"])("Fractions in %s", (id) => {
  it("are shown reduced (d/d as the whole 1)", () => {
    for (const e of draw(topicById(id)!.generate)) {
      for (const [n, d] of fractions(e.show)) expect(isReduced(n, d), e.show).toBe(true);
    }
  });
});

describe("Add and subtract fractions", () => {
  const exercises = draw(topicById("add-subtract-fractions")!.generate) as FractionExercise[];

  it("keeps the denominator, with a result above 0 and up to 1 and both + and − drawn", () => {
    for (const e of exercises) {
      expect(e.show).toMatch(/^\d+\/\d+ [+−] \d+\/\d+ = \?$/);
      const [[a, d], [b, d2]] = fractions(e.show);
      expect(d2).toBe(d);
      const result = e.show.includes("+") ? a + b : a - b;
      expect(e.answer).toEqual({ numerator: result, denominator: d });
      expect(result > 0 && result <= d).toBe(true);
      expect(e.spoken).toMatch(HEBREW);
    }
    expect(new Set(exercises.map((e) => e.show.includes("+")))).toEqual(new Set([true, false]));
  });
});
