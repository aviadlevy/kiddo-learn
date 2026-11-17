import { PRESS } from "./press";
import { useState } from "react";
import type { ChoiceExercise, Exercise, Given } from "./exercise";
import ClockFace, { ROUND_CLOCK } from "./ClockFace";
import { parseTime, type Time } from "./clock";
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
    case "clock":
      return revealed ? <ClockFace time={exercise.answer} className={ROUND_CLOCK} /> : <ClockInput asked={exercise.answer} onAnswer={onAnswer} />;
    case "comparison":
      return <ComparisonButtons onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
    case "quotient-remainder":
      return <QuotientRemainderPad onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
    case "fraction":
      return <FractionInput onAnswer={onAnswer} shown={revealed ? exercise.answer : undefined} />;
  }
}

/** Big buttons side by side, one per choice, so clocks can be compared; revealed, the right one is highlighted and none takes a tap. */
function Choices({ exercise, revealed, onAnswer }: { exercise: ChoiceExercise; revealed: boolean; onAnswer(given: string): void }) {
  return (
    <div role="group" aria-label="אפשרויות" dir="ltr" className="mx-auto grid w-full max-w-xs grid-cols-3 gap-2">
      {exercise.choices.map((choice) => (
        <button key={choice} type="button" disabled={revealed} onClick={() => onAnswer(choice)}
          aria-label={exercise.clockChoices ? choice : undefined}
          className={`flex justify-center rounded-2xl font-display text-3xl font-bold shadow ${exercise.clockChoices ? "p-1" : "py-3"} ${PRESS} ${
            revealed && choice === exercise.answer ? "bg-primary text-primary-foreground" : "bg-card text-foreground disabled:opacity-40"}`}>
          {exercise.clockChoices ? <ClockFace time={parseTime(choice)} /> : choice}
        </button>
      ))}
    </div>
  );
}

/** A clock whose hands the Child sets, then checks with ✓. It starts at 12:00, or 6:00 when 12:00 is asked, so ✓ alone is never right. */
function ClockInput({ asked, onAnswer }: { asked: Time; onAnswer(given: Time): void }) {
  const [time, setTime] = useState<Time>(() => (asked.hour === 12 && asked.minute === 0 ? { hour: 6, minute: 0 } : { hour: 12, minute: 0 }));
  return (
    <div className="flex flex-col items-center gap-3">
      <ClockFace time={time} onChange={setTime} className={ROUND_CLOCK} />
      <button type="button" onClick={() => onAnswer(time)}
        className={`rounded-2xl bg-primary px-10 py-2 font-display text-4xl font-bold text-primary-foreground shadow ${PRESS}`}>✓</button>
    </div>
  );
}
