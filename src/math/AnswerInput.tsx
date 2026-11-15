import type { ChoiceExercise, Exercise, Given } from "./exercise";
import NumberPad from "./NumberPad";
import ComparisonButtons from "./ComparisonButtons";
import QuotientRemainderPad from "./QuotientRemainderPad";
import FractionInput from "./FractionInput";

/** The input for an Exercise's answer kind; with `revealed` it shows the right answer and takes no input. */
export default function AnswerInput({ exercise, revealed, onAnswer }: { exercise: Exercise; revealed: boolean; onAnswer(given: Given): void }) {
  switch (exercise.kind) {
    case "number":
      return <NumberPad onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
    case "choice":
      return <Choices exercise={exercise} revealed={revealed} onAnswer={onAnswer} />;
    case "comparison":
      return <ComparisonButtons onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
    case "quotient-remainder":
      return <QuotientRemainderPad onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
    case "fraction":
      return <FractionInput onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
  }
}

/** Big buttons, one per choice; revealed, the right one is highlighted and none takes a tap. */
function Choices({ exercise, revealed, onAnswer }: { exercise: ChoiceExercise; revealed: boolean; onAnswer(given: string): void }) {
  return (
    <div role="group" aria-label="Choices" dir="ltr" className="mx-auto grid w-full max-w-xs gap-3">
      {exercise.choices.map((choice) => (
        <button key={choice} type="button" disabled={revealed} onClick={() => onAnswer(choice)}
          className={`rounded-2xl py-4 font-display text-4xl font-bold shadow active:scale-95 ${
            revealed && choice === exercise.answer ? "bg-primary text-primary-foreground" : "bg-card text-foreground disabled:opacity-40"}`}>
          {choice}
        </button>
      ))}
    </div>
  );
}
