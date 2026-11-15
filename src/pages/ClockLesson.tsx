import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import ClockFace from "@/math/ClockFace";
import { sayHour } from "@/math/clock";
import { speakHebrew } from "@/lib/speech";
import { CLOCK_LESSON_ID, hasClockLesson } from "@/math/catalogue";
import { useMathGrade } from "@/math/useMathGrade";
import { useFamily } from "@/family/FamilyStore";

/** The Clock Lesson at /math/clock: the Child moves the hour hand and sees and hears the time. No right or wrong answers. Back to the hub when the playing Grade has none. */
export default function ClockLesson() {
  const { grade } = useMathGrade();
  if (grade === null || !hasClockLesson(grade)) return <Navigate to="/math" replace />;
  return <Lesson />;
}

function Lesson() {
  const [hour, setHour] = useState(12);
  const { recordMathRound } = useFamily();
  // One visit is one round; the ref keeps a re-run effect from counting it twice.
  const counted = useRef(false);
  useEffect(() => {
    if (counted.current) return;
    counted.current = true;
    recordMathRound(CLOCK_LESSON_ID);
  }, [recordMathRound]);
  const move = (h: number) => {
    setHour(h);
    speakHebrew(`השעה ${sayHour(h)}`);
  };

  return (
    <section aria-label="Clock Lesson" dir="rtl" className="container mx-auto flex max-w-md flex-col items-center gap-6 px-4 py-8 text-center">
      <h1 className="font-display text-3xl font-bold text-foreground">🕰️ השעון</h1>
      <p className="font-body text-lg text-muted-foreground">הזיזו את המחוג הקצר</p>
      <ClockFace hour={hour} onHourChange={move} />
      <p role="status" aria-label="Time" dir="ltr" className="font-display text-6xl font-bold text-primary">{hour}:00</p>
      <Link to="/math" className="rounded-2xl bg-muted px-6 py-3 font-display text-xl font-bold text-foreground shadow">🏠 חזרה לחשבון</Link>
    </section>
  );
}
