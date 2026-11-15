import { pick, randomInt, type Random, type Topic } from "../exercise";

type Op = "+" | "−" | "×" | ":";

/** A hand-written story about one fixed character; `a op b` is its answer (for ":", a is the whole and b the divisor). */
interface Story {
  op: Op;
  text(a: string, b: string): string;
}

const solve = (op: Op, a: number, b: number) => (op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : a / b);

/** A word problems Topic: a story with two numbers drawn by `operands` for its operation. */
function wordProblems(id: string, stories: Story[], operands: (op: Op, random: Random) => [number, number]): Topic {
  return {
    id,
    name: "בעיות מילוליות",
    emoji: "📖",
    kind: "number",
    generate(random) {
      const story = pick(random, stories);
      const [a, b] = operands(story.op, random);
      const text = story.text(a.toLocaleString("en-US"), b.toLocaleString("en-US"));
      return { kind: "number", show: text, spoken: text, answer: solve(story.op, a, b) };
    },
  };
}

/** Grade 1: one step, adding or subtracting within 20, never below 1. */
export const wordProblemsGrade1 = wordProblems(
  "word-problems-grade1",
  [
    { op: "+", text: (a, b) => `לדני יש ${a} בלונים. אמא נתנה לו עוד ${b} בלונים. כמה בלונים יש לדני עכשיו?` },
    { op: "−", text: (a, b) => `לנועה היו ${a} סוכריות. היא אכלה ${b} סוכריות. כמה סוכריות נשארו לנועה?` },
    { op: "+", text: (a, b) => `יואב ראה ${a} ציפורים על העץ. אחר כך הגיעו עוד ${b} ציפורים. כמה ציפורים יש עכשיו על העץ?` },
    { op: "−", text: (a, b) => `למאיה היו ${a} בלונים. ${b} בלונים עפו לה. כמה בלונים נשארו למאיה?` },
    { op: "+", text: (a, b) => `תמר קטפה ${a} פרחים בבוקר ועוד ${b} פרחים בצהריים. כמה פרחים קטפה תמר?` },
    { op: "−", text: (a, b) => `לעומר היו ${a} מדבקות. הוא נתן לחבר ${b} מדבקות. כמה מדבקות נשארו לעומר?` },
    { op: "+", text: (a, b) => `לשירה יש ${a} עפרונות צבעוניים. היא קנתה עוד ${b} עפרונות. כמה עפרונות יש לשירה עכשיו?` },
    { op: "−", text: (a, b) => `איתי בנה מגדל של ${a} קוביות. ${b} קוביות נפלו. כמה קוביות נשארו במגדל?` },
    { op: "+", text: (a, b) => `הדס אספה ${a} צדפים בים. אחיה נתן לה עוד ${b} צדפים. כמה צדפים יש להדס עכשיו?` },
    { op: "−", text: (a, b) => `לנדב היו ${a} קלפים. הוא הפסיד ${b} קלפים במשחק. כמה קלפים נשארו לנדב?` },
  ],
  // Every number in a story is at least 2: the stories use plural nouns ("1 קוביות" is wrong Hebrew).
  (op, random) => {
    if (op === "+") {
      const a = randomInt(random, 2, 18);
      return [a, randomInt(random, 2, 20 - a)];
    }
    const a = randomInt(random, 3, 20);
    return [a, randomInt(random, 2, a - 1)];
  },
);

/** Grade 4: one step of +, −, × or : within 1,000; divisions are exact. */
export const wordProblemsGrade4 = wordProblems(
  "word-problems-grade4",
  [
    { op: "+", text: (a, b) => `לרון יש ${a} ספרים. הוא קיבל במתנה עוד ${b} ספרים. כמה ספרים יש לרון עכשיו?` },
    { op: "−", text: (a, b) => `גלי חסכה ${a} שקלים. היא שילמה ${b} שקלים על מתנה לאמא. כמה שקלים נשארו לגלי?` },
    { op: "×", text: (a, b) => `יונתן סידר באולם ${a} שורות של כיסאות. בכל שורה יש ${b} כיסאות. כמה כיסאות סידר יונתן?` },
    { op: ":", text: (a, b) => `עדי חילקה ${a} מדבקות שווה בשווה בין ${b} חברות. כמה מדבקות קיבלה כל חברה?` },
    { op: "+", text: (a, b) => `אלון רץ ${a} מטרים בבוקר ועוד ${b} מטרים אחר הצהריים. כמה מטרים רץ אלון בסך הכול?` },
    { op: "−", text: (a, b) => `בספר של יעל יש ${a} עמודים. היא כבר קראה ${b} עמודים. כמה עמודים נשארו לה לקרוא?` },
    { op: "×", text: (a, b) => `רועי קנה ${a} חבילות קלפים. בכל חבילה יש ${b} קלפים. כמה קלפים קנה רועי?` },
    { op: ":", text: (a, b) => `גיא סידר ${a} ביצים בתבניות, ${b} ביצים בכל תבנית. כמה תבניות מילא גיא?` },
    { op: "×", text: (a, b) => `מיכל קוראת ${b} עמודים בכל יום. כמה עמודים תקרא מיכל אחרי ${a} ימים?` },
    { op: ":", text: (a, b) => `ענבר אפתה ${a} עוגיות וסידרה אותן בשקיות, ${b} עוגיות בכל שקית. כמה שקיות מילאה ענבר?` },
  ],
  (op, random) => {
    switch (op) {
      case "+": {
        const a = randomInt(random, 100, 900);
        return [a, randomInt(random, 10, 1000 - a)];
      }
      case "−": {
        const a = randomInt(random, 100, 1000);
        return [a, randomInt(random, 10, a - 1)];
      }
      case "×": {
        const a = randomInt(random, 2, 20);
        return [a, randomInt(random, 2, Math.min(99, Math.floor(1000 / a)))];
      }
      case ":": {
        const b = randomInt(random, 2, 12);
        return [b * randomInt(random, 2, Math.min(99, Math.floor(1000 / b))), b];
      }
    }
  },
);
