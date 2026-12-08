import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { topicsForGrade } from "@/math/catalogue";
import { drawRound, isCorrect, type Given, type Random, type Topic } from "@/math/exercise";
import { useMathGrade } from "@/math/useMathGrade";
import { BackToMathHub } from "@/math/backToMathHub";
import { useFamily } from "@/family/FamilyStore";
import AnswerInput from "@/math/AnswerInput";
import ExerciseDisplay from "@/math/ExerciseDisplay";
import ExerciseSpeech, { useMathMute } from "@/math/ExerciseSpeech";
import ClockFace, { ROUND_CLOCK } from "@/math/ClockFace";
import { speakHebrew } from "@/lib/speech";
import RoundEndMoment from "@/guide/RoundEndMoment";
import Peek from "@/guide/Peek";

const ROUND_LENGTH = 10;
/** Said and shown for a right answer. */
const PRAISE = "כל הכבוד";
/** Wrong tries after which the right answer shows. */
const TRIES = 2;

const newRound = (topic: Topic, random: Random) => drawRound(topic, random, ROUND_LENGTH);

/** A Topic's round at /math/<topicId>; without a Grade, or for a Topic the Grade doesn't play, back to the Math hub. */
export default function MathRound() {
  const { topicId } = useParams();
  const { grade } = useMathGrade();
  const topic = grade === null ? undefined : topicsForGrade(grade).find((t) => t.id === topicId);
  if (!topic) return <BackToMathHub grade={grade} />;
  return <Round key={topic.id} topic={topic} random={Math.random} />;
}

function Round({ topic, random }: { topic: Topic; random: Random }) {
  const [exercises, setExercises] = useState(() => newRound(topic, random));
  const [index, setIndex] = useState(0);
  /** Wrong tries on the current Exercise. */
  const [misses, setMisses] = useState(0);
  /** Exercises whose first try was wrong. */
  const [wrong, setWrong] = useState(0);
  /** Right answers so far: each new one replays the ✓ flash, which hides when it has faded. */
  const [rightAnswers, setRightAnswers] = useState(0);
  /** Wrong tries this round that leave the answer hidden: each one peeks Pandi. */
  const [wrongTries, setWrongTries] = useState(0);
  const [flashing, setFlashing] = useState(false);
  // Daily Activity: each Exercise's first try is an answer; the 10th Exercise done is a round.
  const { recordMathAnswer, recordMathRound } = useFamily();
  const [muted, toggleMute] = useMathMute();
  // Leaving the round silences it; not per Exercise, which would cut off the praise.
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const next = () => {
    if (index + 1 === ROUND_LENGTH) recordMathRound(topic.id);
    setIndex((i) => i + 1);
    setMisses(0);
  };
  const again = () => {
    setExercises(newRound(topic, random));
    setIndex(0);
    setMisses(0);
    setWrong(0);
    setWrongTries(0); // else the new round's Peek mounts with the old count and peeks before any answer
    setFlashing(false);
  };

  // A band over the nav bar, fading out, so a right answer is seen without slowing the round, blocking taps or covering the next answer.
  const flash = flashing && (
    <div key={rightAnswers} role="status" aria-label="תשובה נכונה" onAnimationEnd={() => setFlashing(false)}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-3 bg-card py-2 shadow-md animate-cheer motion-reduce:animate-cheer-fade">
      <span className="text-4xl">✅</span>
      <span className="font-display text-4xl font-bold text-success">{PRAISE}!</span>
    </div>
  );

  if (index === ROUND_LENGTH) return <>{flash}<Summary topic={topic} right={ROUND_LENGTH - wrong} muted={muted} onAgain={again} /></>;

  const exercise = exercises[index];
  const revealed = misses >= TRIES;
  const retrying = misses > 0 && !revealed;
  // Every try lands here: the first try of each Exercise is the one that counts.
  const answer = (given: Given) => {
    const right = isCorrect(exercise, given);
    if (misses === 0) recordMathAnswer(topic.id, right);
    if (right) {
      if (!muted) speakHebrew(PRAISE);
      setRightAnswers((n) => n + 1);
      setFlashing(true);
      return next();
    }
    if (misses === 0) setWrong((w) => w + 1);
    setMisses((m) => m + 1);
    // Not on the try that reveals the answer: the answer is the feedback then, and a peek could cover it.
    if (misses + 1 < TRIES) setWrongTries((n) => n + 1);
  };

  return (
    <>
      {flash}
      {/* Compact, so a phone shows the Exercise, its answer and ✓ (or הבא) without scrolling; held sideways, side by side. */}
      <section aria-label={topic.name} dir="rtl" className="container mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-3 text-center low:py-2 short:max-w-3xl short:flex-row short:gap-6">
        <div className="flex w-full flex-col items-center gap-3 short:flex-1">
          <div className="flex flex-wrap items-baseline justify-center gap-x-3">
            <h1 className="font-display text-2xl font-bold text-foreground">{topic.emoji} {topic.name}</h1>
            <p role="status" aria-label="מספר תרגיל" dir="ltr" className="font-body text-lg text-muted-foreground">{index + 1} / {ROUND_LENGTH}</p>
          </div>
          {exercise.prompt && <p className="font-display text-2xl font-bold text-foreground">{exercise.prompt}</p>}
          {exercise.clock !== undefined && <ClockFace time={exercise.clock} className={ROUND_CLOCK} />}
          <ExerciseDisplay exercise={exercise} />
          <ExerciseSpeech key={index} spoken={exercise.spoken} muted={muted} onToggleMute={toggleMute} />
          {retrying && <p role="status" aria-label="תשובה שגויה" className="font-display text-2xl font-bold text-destructive">❌ נסו שוב</p>}
          {revealed && <p className="font-display text-2xl font-bold text-primary">התשובה הנכונה:</p>}
        </div>
        <div className="flex w-full flex-col items-center gap-3 short:flex-1">
          {/* Keyed by try, so a wrong try clears the input and replays the shake. */}
          <div key={`${index}-${misses}`} className={`w-full ${retrying ? "animate-shake motion-reduce:animate-none" : ""}`}>
            <AnswerInput exercise={exercise} revealed={revealed} onAnswer={answer} />
          </div>
          {revealed && (
            <button type="button" onClick={next} className="rounded-2xl bg-primary px-8 py-2 font-display text-2xl font-bold text-primary-foreground shadow">
              הבא ←
            </button>
          )}
        </div>
      </section>
      <Peek count={wrongTries} />
    </>
  );
}

const starsFor = (right: number) => (right >= 9 ? 3 : right >= 6 ? 2 : 1);

function Summary({ topic, right, muted, onAgain }: { topic: Topic; right: number; muted: boolean; onAgain(): void }) {
  return (
    <section aria-label={topic.name} dir="rtl" className="container mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-12 text-center">
      <div role="status" aria-label="סיכום סיבוב" className="flex flex-col items-center gap-2">
        <p className="text-7xl">{"⭐".repeat(starsFor(right))}</p>
        <p className="font-display text-3xl font-bold text-foreground"><span dir="ltr">{right} / {ROUND_LENGTH}</span> נכון בפעם הראשונה</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={onAgain} className="rounded-2xl bg-primary px-6 py-3 font-display text-xl font-bold text-primary-foreground shadow">🔄 שוב</button>
        <Link to="/math" className="rounded-2xl bg-muted px-6 py-3 font-display text-xl font-bold text-foreground shadow">🏠 חזרה לחשבון</Link>
      </div>
      <RoundEndMoment muted={muted} />
    </section>
  );
}
