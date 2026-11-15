import { describe, it, expect } from "vitest";
import { topicById, topicsForGrade } from "./catalogue";
import { draw } from "@/test/seededRandom";

const HEBREW = /[֐-׿]/;
/** The numbers a story mentions, in order. */
const numbersIn = (story: string) => (story.match(/\d[\d,]*/g) ?? []).map((n) => Number(n.replace(/,/g, "")));

describe.each([
  { grade: 1 as const, id: "word-problems-grade1", max: 20, ops: (x: number, y: number) => [x + y, x - y, y - x] },
  { grade: 4 as const, id: "word-problems-grade4", max: 1000, ops: (x: number, y: number) => [x + y, x - y, y - x, x * y, x / y, y / x] },
])("Grade $grade word problems", ({ grade, id, max, ops }) => {
  const topic = topicById(id)!;
  const exercises = draw(topic.generate, 1000);

  it("are the Grade's last Topic", () => {
    const topics = topicsForGrade(grade);
    expect(topics[topics.length - 1]).toBe(topic);
  });

  it("speak the whole Hebrew story they show", () => {
    for (const e of exercises) {
      expect(e.show).toMatch(HEBREW);
      expect(e.spoken).toBe(e.show);
    }
  });

  it("are one step on two numbers in the Grade's range, with a whole, positive answer", () => {
    for (const e of exercises) {
      const numbers = numbersIn(e.show);
      expect(numbers).toHaveLength(2);
      const [x, y] = numbers;
      const answer = e.answer as number;
      for (const n of [x, y, answer]) expect(n > 0 && n <= max).toBe(true);
      // Stories count with plural nouns, so a story never says 1.
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(2);
      // A whole answer equal to x : y means the division had no remainder.
      expect(Number.isInteger(answer)).toBe(true);
      expect(ops(x, y)).toContain(answer);
    }
  });

  it("come from about 10 stories, about boys and about girls", () => {
    const stories = new Set(exercises.map((e) => e.show.replace(/\d[\d,]*/g, "#")));
    expect(stories.size).toBeGreaterThanOrEqual(10);
    expect(exercises.some((e) => /הוא |נתן |קנה /.test(e.show))).toBe(true);
    expect(exercises.some((e) => /היא |נתנה |קנתה /.test(e.show))).toBe(true);
  });
});
