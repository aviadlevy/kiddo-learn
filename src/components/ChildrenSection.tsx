import { useState } from "react";
import { useFamily } from "@/family/FamilyStore";
import { Child, ChildDraft, DEFAULT_CHILD_EMOJI, familyErrorOf } from "@/family/transport";
import { childById } from "@/family/children";
import { MAX_CHILDREN } from "@/family/rules";
import { mockTestLine } from "./WordListsSection";
import GradePicker, { gradeLabel } from "./GradePicker";
import Emoji, { emojify } from "@/components/Emoji";

/** The emoji a Parent picks from for a Child; the first is the default. */
const CHILD_EMOJI = [DEFAULT_CHILD_EMOJI, "🦊", "🐼", "🐯", "🦁", "🐨", "🐸", "🐵", "🐰", "🐻", "🦄", "🐙", "🐬", "🦖", "🐢", "🐝"];

const inputClass = "w-full rounded-xl border border-input bg-background px-4 py-2.5 font-body text-foreground outline-none focus:ring-2 focus:ring-ring";
const buttonClass = "rounded-xl bg-primary px-5 py-2.5 font-body font-bold text-primary-foreground shadow-md disabled:opacity-50";
const smallButton = "min-h-11 rounded-lg bg-muted px-3 py-1.5 text-sm font-bold text-muted-foreground disabled:opacity-50";

export const newChildDraft = (): ChildDraft => ({ nickname: "", emoji: DEFAULT_CHILD_EMOJI });

/** The nickname field and the emoji picker of a Child form. */
export function ChildFields({ id, label, draft, onChange }: { id: string; label: string; draft: ChildDraft; onChange(draft: ChildDraft): void }) {
  return (
    <>
      <label htmlFor={id} className="text-sm font-semibold text-muted-foreground">{label}</label>
      <input id={id} value={draft.nickname} onChange={(e) => onChange({ ...draft, nickname: e.target.value })} maxLength={30} placeholder="לדוגמה: נועה" className={inputClass} />
      {/* The emoji picks are scrolled through on a phone rather than wrapped onto many rows. */}
      <div role="radiogroup" aria-label="אימוג'י" className="flex gap-1 overflow-x-auto py-1">
        {CHILD_EMOJI.map((emoji) => (
          <button key={emoji} type="button" role="radio" aria-checked={draft.emoji === emoji} aria-label={emoji}
            onClick={() => onChange({ ...draft, emoji })}
            className={`min-h-11 min-w-11 shrink-0 rounded-lg p-1.5 text-2xl ${draft.emoji === emoji ? "bg-primary/20 ring-2 ring-primary" : "hover:bg-muted"}`}>
            <Emoji char={emoji} />
          </button>
        ))}
      </div>
    </>
  );
}

/** A form to add a Child (no `child`) or change one; it refuses the nickname and emoji of one of the `others`, so the two can be told apart. */
function ChildForm({ child, others, busy, onSave, onCancel }: { child?: Child; others: Child[]; busy: boolean; onSave(draft: ChildDraft): void; onCancel(): void }) {
  const [draft, setDraft] = useState<ChildDraft>(child ? { nickname: child.nickname, emoji: child.emoji, grade: child.grade } : newChildDraft());
  const twin = others.some((o) => o.emoji === draft.emoji && o.nickname.trim().toLowerCase() === draft.nickname.trim().toLowerCase());
  const needsGrade = !child && !draft.grade;
  return (
    <form aria-label={child?.nickname ?? "ילד/ה חדש/ה"} className="flex flex-col gap-2 rounded-xl bg-accent/50 p-4"
      onSubmit={(e) => { e.preventDefault(); onSave({ ...draft, nickname: draft.nickname.trim() }); }}>
      <ChildFields id={`child-nickname-${child?.id ?? "new"}`} label="כינוי" draft={draft} onChange={setDraft} />
      <GradePicker value={draft.grade} onChange={(grade) => setDraft({ ...draft, grade })} />
      {/* A new Child needs a Grade; one saved before Grades may stay without until the Parent picks one. */}
      {needsGrade && <p className="text-sm text-muted-foreground">בחרו כיתה כדי להוסיף</p>}
      {twin && <p role="alert" className="text-sm font-bold text-destructive">כבר יש ילד/ה עם הכינוי והאימוג'י האלה. שנו אחד מהם כדי שיהיה אפשר להבדיל ביניהם.</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !draft.nickname.trim() || needsGrade || twin} className={buttonClass}>{child ? "שמירה" : "הוספה"}</button>
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-xl bg-muted px-5 py-2.5 font-bold text-muted-foreground">ביטול</button>
      </div>
    </form>
  );
}

/** Settings → Children: a Parent Device adds, renames and removes the Family's Children. */
export default function ChildrenSection() {
  const { family, children, addChild, updateChild, removeChild, words, wordLists, setActiveList, childStates } = useFamily();
  /** The Child being changed, "new" while adding one, or null. */
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (family.role !== "parent") return null;

  const run = async (command: () => Promise<void>) => {
    setBusy(true);
    const failed = await familyErrorOf(command);
    setError(failed);
    setBusy(false);
    if (!failed) setEditing(null);
  };

  /** The latest Mock Test Result on the Child's Active List, as one line. */
  const latestMockTest = (child: Child) => {
    const result = child.activeListId && childById(childStates, child.id)?.mockTests[child.activeListId];
    return result ? mockTestLine(result, words) : null;
  };

  const remove = (child: Child) => {
    if (window.confirm(`להסיר את ${child.nickname}? כל ההתקדמות, מבחני התרגול והפעילות היומית של ${child.nickname} יימחקו לתמיד.`)) {
      run(() => removeChild(child.id));
    }
  };

  return (
    <section aria-label="ילדים" className="mx-auto mb-8 max-w-2xl rounded-2xl bg-card p-5 shadow-md" dir="rtl">
      <h2 className="mb-3 font-display text-xl font-bold text-foreground"><Emoji char="🧒" /> ילדים</h2>
      {error && <p role="alert" className="mb-3 rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive">{error}</p>}
      <div className="flex flex-col gap-2">
        {children.map((child) => editing === child.id
          ? <ChildForm key={child.id} child={child} others={children.filter((c) => c.id !== child.id)} busy={busy} onCancel={() => setEditing(null)}
              onSave={(draft) => run(() => updateChild(child.id, draft))} />
          : (
            <div key={child.id} role="group" aria-label={child.nickname} className="flex flex-wrap items-center gap-2 rounded-xl bg-accent/50 px-4 py-3">
              <p className="min-w-0 flex-1 font-display text-lg font-bold text-foreground"><Emoji char={child.emoji} /> {child.nickname}{child.grade && <span className="ms-2 text-sm text-muted-foreground">{gradeLabel(child.grade)}</span>}</p>
              <button onClick={() => { setError(null); setEditing(child.id); }} disabled={busy} className={smallButton}>עריכה</button>
              {/* A Family always has a Child to play. */}
              {children.length > 1 && <button onClick={() => remove(child)} disabled={busy} className={`${smallButton} text-destructive`}>הסרה</button>}
              <div className="flex w-full flex-wrap items-center gap-3">
                <select aria-label="רשימה פעילה" value={child.activeListId ?? ""} disabled={busy}
                  onChange={(e) => run(() => setActiveList(child.id, e.target.value || null))}
                  className="min-h-11 min-w-48 flex-1 rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground">
                  <option value="">🌍 כל המילים</option>
                  {wordLists.map((list) => <option key={list.id} value={list.id}>{list.name}</option>)}
                </select>
                <label className="flex min-h-11 items-center gap-2 text-sm font-bold text-foreground">
                  <input type="checkbox" checked={child.listLocked} disabled={busy} className="h-6 w-6"
                    onChange={(e) => run(() => setActiveList(child.id, child.activeListId, e.target.checked))} />
                  <Emoji char="🔒" /> נעילת הרשימה הפעילה
                </label>
              </div>
              {latestMockTest(child) && <p className="w-full text-sm font-semibold text-foreground" dir="ltr">{emojify(latestMockTest(child)!)}</p>}
            </div>
          ))}
        {editing === "new" && (
          <ChildForm others={children} busy={busy} onCancel={() => setEditing(null)} onSave={(draft) => run(() => addChild(draft))} />
        )}
        {editing !== "new" && children.length < MAX_CHILDREN && (
          <button onClick={() => { setError(null); setEditing("new"); }}
            className="mt-2 rounded-2xl border-2 border-dashed border-primary/30 p-4 font-bold text-primary"><Emoji char="➕" /> הוספת ילד/ה</button>
        )}
      </div>
    </section>
  );
}
