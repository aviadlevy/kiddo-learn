import { describe, it, expect } from "vitest";
import { allTopics, topicById, topicsForGrade } from "./catalogue";
import { drawRound, isCorrect, type NumberExercise, type Topic } from "./exercise";
import { draw, seededRandom } from "@/test/seededRandom";
import { TOPIC_IDS } from "./topicIds";

const HEBREW = /[֐-׿]/;

describe("The Topic catalogue", () => {
  it("lists every Topic's id, in catalogue order, where the server reads them", () => {
    expect(allTopics.map((t) => t.id)).toEqual(TOPIC_IDS);
  });

  it("Topic ids are unique", () => {
    const ids = allTopics.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("Grades 1-3 play Grade 1's Topics and Grades 4-6 Grade 4's", () => {
    expect(topicsForGrade(1).map((t) => t.id)).toContain("add-subtract-10");
    expect(topicsForGrade(2)).toEqual(topicsForGrade(1));
    expect(topicsForGrade(3)).toEqual(topicsForGrade(1));
    expect(topicsForGrade(4)).not.toContain(topicById("add-subtract-10"));
    expect(topicsForGrade(5)).toEqual(topicsForGrade(4));
    expect(topicsForGrade(6)).toEqual(topicsForGrade(4));
  });

  it("every Exercise has a Hebrew sentence to speak and the Topic's answer kind", () => {
    for (const topic of allTopics) {
      for (const exercise of draw(topic.generate)) {
        expect(exercise.spoken).toMatch(HEBREW);
        expect(exercise.kind).toBe(topic.kind);
      }
    }
  });
});

describe("A round", () => {
  it.each(allTopics.map((t) => [t.id, t] as const))("of %s has no repeated Exercise", (_, topic) => {
    const random = seededRandom(3);
    for (let r = 0; r < 50; r++) {
      const shown = drawRound(topic, random, 10).map((e) => JSON.stringify([e.show, e.clock, e.answer]));
      expect(new Set(shown).size).toBe(10);
    }
  });

  it("still fills up when the Topic has fewer distinct Exercises than the round", () => {
    const tiny: Topic = { ...topicById("add-subtract-10")!, generate: (random) => ({ kind: "number", show: "", spoken: "", answer: Math.floor(random() * 3) }) };
    const round = drawRound(tiny, seededRandom(1), 10);
    expect(round).toHaveLength(10);
    expect(new Set(round.map((e) => e.answer))).toEqual(new Set([0, 1, 2]));
  });
});

describe("Add and subtract within 10", () => {
  const exercises = draw(topicById("add-subtract-10")!.generate) as NumberExercise[];

  it("operands and answers stay within 0-10, with both + and − drawn", () => {
    for (const e of exercises) {
      const [, a, op, b] = e.show.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
      const [x, y] = [Number(a), Number(b)];
      expect(e.answer).toBe(op === "+" ? x + y : x - y);
      for (const n of [x, y, e.answer]) expect(n >= 0 && n <= 10).toBe(true);
    }
    expect(new Set(exercises.map((e) => e.show.includes("+")))).toEqual(new Set([true, false]));
  });

  it("checks an answer", () => {
    const e = exercises[0];
    expect(isCorrect(e, e.answer)).toBe(true);
    expect(isCorrect(e, e.answer + 1)).toBe(false);
  });
});
