import { useState } from "react";
import { getCategoryLabel } from "@/data/learningData";
import type { ReviewRow, ShownRow } from "@/lib/reviewRows";
import Emoji from "@/components/Emoji";

const ALL = "All";
const fieldClass = "w-full rounded-xl border border-input bg-background px-4 py-3 font-body text-foreground outline-none focus:ring-2 focus:ring-ring";

type RowChanges = Partial<Omit<ReviewRow, "id">>;

/** One row: ticked or not, its Word Bank status, and its fields once open. A new row is always open, so its Hebrew can be filled in. */
function Row({ row, onChange }: { row: ShownRow; onChange(changes: RowChanges): void }) {
  // A row to fix has no English yet, so its Hebrew names it.
  const label = row.english || row.hebrew;
  const open = row.open || !row.inBank;
  return (
    <li role="group" aria-label={label} className={`flex flex-col gap-2 rounded-xl px-4 py-2 ${row.ticked ? "bg-primary/15 ring-2 ring-primary" : "bg-accent/50"}`}>
      <div className="flex min-h-10 items-center gap-3">
        {/* The label pads the box to a 44px tap target. */}
        <label className="-m-2 flex min-h-11 min-w-11 shrink-0 items-center justify-center">
          <input type="checkbox" checked={row.ticked} onChange={() => onChange({ ticked: !row.ticked })} aria-label={label} className="h-6 w-6 accent-primary" />
        </label>
        {!open && <span className="text-2xl"><Emoji char={row.emoji} /></span>}
        <span className="min-w-0 flex-1">
          <span lang="en" className="long-word block font-display font-bold text-foreground" dir="ltr">{row.english || "?"}</span>
          {!open && <span className="block text-sm text-muted-foreground">{row.hebrew}</span>}
        </span>
        <span className="text-xs font-bold text-muted-foreground">{row.inBank ? "✓" : "חדשה · לבדוק"}</span>
        {!open && (
          <button type="button" onClick={() => onChange({ open: true })} aria-label={`עריכת ${label}`} className="min-h-11 min-w-11 rounded-lg px-2 py-1 text-sm"><Emoji char="✏️" /></button>
        )}
      </div>
      {open && (
        // On a phone the English gets its own row, so each field fits its placeholder.
        <div className="grid grid-cols-[1fr_5rem] gap-2 sm:grid-cols-[1fr_1fr_5rem]">
          <input value={row.english} onChange={(e) => onChange({ english: e.target.value, open: true })} aria-label={`אנגלית ל-${label}`}
            placeholder="באנגלית (חובה)" maxLength={60} dir="ltr" className={`${fieldClass} col-span-2 sm:col-span-1`} />
          <input value={row.hebrew} onChange={(e) => onChange({ hebrew: e.target.value, open: true })} aria-label={`עברית ל-${label}`}
            placeholder="עברית (חובה)" maxLength={60} dir="rtl" className={fieldClass} />
          <input value={row.emoji} onChange={(e) => onChange({ emoji: e.target.value, open: true })} aria-label={`אימוג׳י ל-${label}`}
            placeholder="🙂" maxLength={16} className={`${fieldClass} text-center`} />
        </div>
      )}
    </li>
  );
}

/** The one screen where a Parent ticks the Words that go into a Word List, filtered by category or search, and fixes any row before saving. */
export default function ReviewScreen({ rows, onChange }: { rows: ShownRow[]; onChange(row: ShownRow, changes: RowChanges): void }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(ALL);
  const categories = [...new Set(rows.map((r) => r.category))];
  const query = search.trim().toLowerCase();
  // A row being edited stays shown even once its new English no longer matches the filter.
  const shown = rows.filter((r) => r.open
    || ((category === ALL || r.category === category) && (!query || r.english.toLowerCase().includes(query) || r.hebrew.includes(query))));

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
        {shown.map((r) => <Row key={r.id} row={r} onChange={(changes) => onChange(r, changes)} />)}
      </ul>
      {shown.length === 0 && <p className="text-center text-sm text-muted-foreground">אין מילים מתאימות</p>}
    </div>
  );
}
