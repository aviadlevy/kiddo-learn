import { useState } from "react";
import GradePicker, { gradeLabel } from "@/components/GradePicker";
import { useFamily } from "@/family/FamilyStore";
import { familyErrorOf } from "@/family/transport";
import { useMathGrade } from "@/math/useMathGrade";

/** The Math hub: the Grade it plays. shortcut: no Topics yet; they land from #47 on. */
export default function MathHub() {
  const { playingChild } = useFamily();
  const { grade, setGrade } = useMathGrade();
  const [error, setError] = useState<string | null>(null);
  // A Playing Child's Grade is set here only while missing, then in Settings; a device's own can always change here.
  const showPicker = setGrade !== null && (!playingChild || grade === null);

  return (
    <section aria-label="Math" className="container mx-auto flex flex-col items-center gap-4 px-4 py-12 text-center" dir="rtl">
      <div className="text-7xl">🔢</div>
      <h1 className="font-display text-5xl font-bold text-foreground">חשבון</h1>
      {grade !== null && <p role="status" aria-label="Grade" className="font-display text-2xl font-bold text-primary">{gradeLabel(grade)}</p>}
      {grade === null && !setGrade && <p className="font-body text-xl text-muted-foreground">בקשו מהורה לבחור כיתה</p>}
      {showPicker && (
        <>
          {grade === null && <p className="font-body text-xl text-muted-foreground">באיזו כיתה?</p>}
          <GradePicker value={grade} onChange={async (g) => setError(await familyErrorOf(() => setGrade(g)))} />
        </>
      )}
      {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive">{error}</p>}
    </section>
  );
}
