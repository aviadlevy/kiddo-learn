import { GRADES, type Grade } from "@/family/rules";

/** A Grade's Hebrew letter, as schools write it: 1 → א׳. */
export const gradeLetter = (grade: number) => `${"אבגדהו"[grade - 1]}׳`;
/** A Grade as the app shows it: 1 → כיתה א׳. */
export const gradeLabel = (grade: number) => `כיתה ${gradeLetter(grade)}`;

/** Picks a Grade, א׳ to ו׳. */
export default function GradePicker({ value, onChange, disabled }: { value: Grade | null | undefined; onChange(grade: Grade): void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="כיתה" className="flex flex-wrap gap-1">
      {GRADES.map((grade) => (
        <button key={grade} type="button" role="radio" aria-checked={value === grade} aria-label={gradeLetter(grade)} disabled={disabled}
          onClick={() => onChange(grade)}
          className={`min-h-11 min-w-11 rounded-lg px-2 py-1.5 font-display text-lg font-bold disabled:opacity-50 ${value === grade ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
          {gradeLetter(grade)}
        </button>
      ))}
    </div>
  );
}
