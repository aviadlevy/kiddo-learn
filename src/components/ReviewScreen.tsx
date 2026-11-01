import { useState } from "react";
import { getCategoryLabel } from "@/data/learningData";

/** One candidate Word on the review screen. Ticking, typing and photos all produce these. */
export interface ReviewRow {
  english: string;
  hebrew: string;
  emoji: string;
  category: string;
  ticked: boolean;
  /** ✓ when the Word is already in the Word Bank; otherwise it's new and needs checking. */
  inBank: boolean;
}

const ALL = "All";
const fieldClass = "w-full rounded-xl border border-input bg-background px-4 py-3 font-body text-foreground outline-none focus:ring-2 focus:ring-ring";

/** A new Word's row: the Parent fills in its Hebrew (required) and emoji (optional). */
function NewWordRow({ row, onToggle, onEdit }: { row: ReviewRow; onToggle(): void; onEdit(changes: Partial<ReviewRow>): void }) {
  return (
    <li role="group" aria-label={row.english} className={`flex flex-col gap-2 rounded-xl px-4 py-2 ${row.ticked ? "bg-primary/15 ring-2 ring-primary" : "bg-accent/50"}`}>
      <div className="flex min-h-10 items-center gap-3">
        <input type="checkbox" checked={row.ticked} onChange={onToggle} aria-label={row.english} className="h-5 w-5 shrink-0 accent-primary" />
        <span className="min-w-0 flex-1 font-display font-bold text-foreground" dir="ltr">{row.english}</span>
        <span className="text-xs font-bold text-muted-foreground">חדשה · לבדוק</span>
      </div>
      <div className="grid grid-cols-[1fr_5rem] gap-2">
        <input value={row.hebrew} onChange={(e) => onEdit({ hebrew: e.target.value })} aria-label={`עברית ל-${row.english}`}
          placeholder="עברית (חובה)" maxLength={60} dir="rtl" className={fieldClass} />
        <input value={row.emoji} onChange={(e) => onEdit({ emoji: e.target.value })} aria-label={`אימוג׳י ל-${row.english}`}
          placeholder="🙂" maxLength={16} className={`${fieldClass} text-center`} />
      </div>
    </li>
  );
}

/** The one screen where a Parent ticks the Words that go into a Word List, filtered by category or search; new Words are filled in here. */
export default function ReviewScreen({ rows, onToggle, onEdit }: {
  rows: ReviewRow[];
  onToggle(english: string): void;
  onEdit(english: string, changes: Partial<ReviewRow>): void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(ALL);
  const categories = [...new Set(rows.map((r) => r.category))];
  const query = search.trim().toLowerCase();
  const shown = rows.filter((r) =>
    (category === ALL || r.category === category)
    && (!query || r.english.toLowerCase().includes(query) || r.hebrew.includes(query)));

  return (
    <div className="flex flex-col gap-3" dir="rtl">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted-foreground">
          חיפוש
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Dog / כלב" className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted-foreground">
          קטגוריה
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={fieldClass}>
            <option value={ALL}>{getCategoryLabel(ALL)}</option>
            {categories.map((c) => <option key={c} value={c}>{getCategoryLabel(c)}</option>)}
          </select>
        </label>
      </div>

      <p className="text-sm text-muted-foreground">נבחרו <b className="text-primary">{rows.filter((r) => r.ticked).length}</b> מילים</p>

      <ul className="flex flex-col gap-2">
        {shown.map((r) => !r.inBank ? (
          <NewWordRow key={r.english} row={r} onToggle={() => onToggle(r.english)} onEdit={(changes) => onEdit(r.english, changes)} />
        ) : (
          <li key={r.english}>
            <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-4 py-2 ${r.ticked ? "bg-primary/15 ring-2 ring-primary" : "bg-accent/50"}`}>
              <input type="checkbox" checked={r.ticked} onChange={() => onToggle(r.english)} aria-label={r.english} className="h-5 w-5 shrink-0 accent-primary" />
              <span className="text-2xl">{r.emoji}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-bold text-foreground" dir="ltr">{r.english}</span>
                <span className="block text-sm text-muted-foreground">{r.hebrew}</span>
              </span>
              <span className="text-xs font-bold text-muted-foreground">✓</span>
            </label>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="text-center text-sm text-muted-foreground">אין מילים מתאימות</p>}
    </div>
  );
}
