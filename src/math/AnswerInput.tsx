import type { Exercise, Given } from "./exercise";
import NumberPad from "./NumberPad";
import ComparisonButtons from "./ComparisonButtons";
import QuotientRemainderPad from "./QuotientRemainderPad";

/** The input for an Exercise's answer kind; with `revealed` it shows the right answer and takes no input. */
export default function AnswerInput({ exercise, revealed, onAnswer }: { exercise: Exercise; revealed: boolean; onAnswer(given: Given): void }) {
  switch (exercise.kind) {
    case "number":
      return <NumberPad onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
    case "comparison":
      return <ComparisonButtons onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
    case "quotient-remainder":
      return <QuotientRemainderPad onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
  }
}
