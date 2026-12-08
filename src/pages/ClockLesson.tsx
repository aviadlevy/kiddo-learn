import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import ClockFace from "@/math/ClockFace";
import { formatTime, sayTime, type Time } from "@/math/clock";
import { speakHebrew, useHebrewVoice } from "@/lib/speech";
import { MuteSwitch, useMathMute } from "@/math/ExerciseSpeech";
import { CLOCK_LESSON_ID, hasClockLesson } from "@/math/catalogue";
import { useMathGrade } from "@/math/useMathGrade";
import { BackToMathHub } from "@/math/backToMathHub";
import { useFamily } from "@/family/FamilyStore";
import Emoji from "@/components/Emoji";

/** The Clock Lesson at /math/clock: the Child moves the hands and sees and hears the time. No right or wrong answers. Back to the hub when the playing Grade has none. */
export default function ClockLesson() {
  const { grade } = useMathGrade();
  if (grade === null || !hasClockLesson(grade)) return <BackToMathHub grade={grade} />;
  return <Lesson />;
}

/** How long the hands rest before the time is said, so a drag says only where it stops. */
export const SETTLE_MS = 400;

function Lesson() {
  const [time, setTime] = useState<Time>({ hour: 12, minute: 0 });
  const { recordMathRound } = useFamily();
  // One visit is one round; the ref keeps a re-run effect from counting it twice.
  const counted = useRef(false);
  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    recordMathRound(CLOCK_LESSON_ID);
  }, [recordMathRound]);
  const [muted, toggleMute] = useMathMute();
  const hasVoice = useHebrewVoice();
  const saying = useRef<number>();
  // Leaving the lesson silences it.
  useEffect(() => () => { window.clearTimeout(saying.current); window.speechSynthesis?.cancel(); }, []);
  const move = (t: Time) => {
    setTime(t);
    window.clearTimeout(saying.current);
    if (!muted) saying.current = window.setTimeout(() => speakHebrew(`השעה ${sayTime(t)}`), SETTLE_MS);
  };

  return (
    <section aria-label="שיעור השעון" dir="rtl" className="container mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-8 text-center">
      <h1 className="font-display text-3xl font-bold text-foreground"><Emoji char="🕰️" /> השעון</h1>
      <p className="font-body text-lg text-muted-foreground">הזיזו את המחוגים</p>
      {hasVoice && <MuteSwitch muted={muted} onToggle={() => { window.clearTimeout(saying.current); toggleMute(); }} />}
      <ClockFace time={time} onChange={move} />
      <p role="status" aria-label="שעה" dir="ltr" className="font-display text-6xl font-bold text-primary">{formatTime(time)}</p>
      <Link to="/math" className="rounded-2xl bg-muted px-6 py-3 font-display text-xl font-bold text-foreground shadow"><Emoji char="🏠" /> חזרה לחשבון</Link>
    </section>
  );
}
