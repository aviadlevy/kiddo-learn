import { useState } from "react";
import type { VocabWord } from "@/data/learningData";
import { useFamily } from "@/family/FamilyStore";
import { familyErrorOf, WordList } from "@/family/transport";
import { wordKey } from "@/family/wordBank";
import { photoRows, type PhotoRow } from "@/lib/photoRows";
import ReviewScreen, { ReviewRow } from "./ReviewScreen";

const fieldClass = "w-full rounded-xl border border-input bg-background px-4 py-3 font-body text-foreground outline-none focus:ring-2 focus:ring-ring";
const primaryButton = "rounded-xl bg-primary px-5 py-3 font-body font-bold text-primary-foreground shadow-md disabled:opacity-50";
const smallButton = "rounded-lg bg-muted px-3 py-2 text-sm font-bold text-foreground disabled:opacity-50";

const newWord = (english: string): VocabWord => ({ english, hebrew: "", emoji: "", category: "Custom" });

/** Creates a Word List, or edits `list`, by ticking Words on the review screen or typing them one per line. */
function WordListEditor({ list, onDone }: { list?: WordList; onDone(): void }) {
  const { words, saveWordList, addWords } = useFamily();
  const [name, setName] = useState(list?.name ?? "");
  const [testDate, setTestDate] = useState(list?.testDate ?? "");
  const [ticked, setTicked] = useState(() => new Set(list?.words ?? []));
  const [typed, setTyped] = useState("");
  const bankKeys = new Set(words.map((w) => wordKey(w.english)));
  // Words not in the Word Bank: typed ones, and list Words the Word Bank lost; saving adds them to it.
  const [newWords, setNewWords] = useState(() => (list?.words ?? []).filter((key) => !bankKeys.has(key)).map(newWord));
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bankRows: ReviewRow[] = words.map((w) => ({ ...w, ticked: ticked.has(wordKey(w.english)), inBank: true }));
  const newRows: ReviewRow[] = newWords.map((w) => ({ ...w, ticked: ticked.has(wordKey(w.english)), inBank: false }));
  const newToSave = newWords.filter((w) => ticked.has(wordKey(w.english)));
  const missingHebrew = newToSave.some((w) => !w.hebrew.trim());

  /** Ticks each typed line's Word, adding a new row for each Word the Word Bank doesn't have. */
  const addTyped = () => {
    const lines = typed.split("\n").map((l) => l.trim().replace(/\s+/g, " ")).filter(Boolean);
    const seen = new Set([...bankKeys, ...newWords.map((w) => wordKey(w.english))]);
    const fresh = lines.filter((english) => !seen.has(wordKey(english)) && seen.add(wordKey(english))).map(newWord);
    setNewWords([...newWords, ...fresh]);
    setTicked((prev) => new Set([...prev, ...lines.map(wordKey)]));
    setTyped("");
  };

  /** Adds rows read from photos: matching rows are merged, not repeated; a new row keeps the first Hebrew read for it. */
  const addPhotoRows = (rows: PhotoRow[]) => {
    setNewWords((prev) => rows.filter((r) => !bankKeys.has(wordKey(r.english))).reduce((acc, r) => {
      const same = acc.find((w) => wordKey(w.english) === wordKey(r.english));
      if (!same) return [...acc, { ...newWord(r.english), hebrew: r.hebrew }];
      return same.hebrew ? acc : acc.map((w) => (w === same ? { ...w, hebrew: r.hebrew } : w));
    }, prev));
    setTicked((prev) => new Set([...prev, ...rows.filter((r) => r.ticked).map((r) => wordKey(r.english))]));
  };

  /** Reads photos on the device; the OCR engine loads only now, on first use. */
  const readPhotoFiles = async (input: HTMLInputElement) => {
    const files = [...(input.files ?? [])];
    input.value = "";
    if (!files.length) return;
    setReading(true);
    setError(null);
    try {
      const { readPhotos } = await import("@/lib/ocr");
      addPhotoRows(photoRows(await readPhotos(files), words));
    } catch {
      setError("לא הצלחנו לקרוא את התמונה. נסו שוב או הקלידו את המילים.");
    } finally {
      setReading(false);
    }
  };

  const editNew = (english: string, changes: Partial<VocabWord>) =>
    setNewWords((prev) => prev.map((w) => (w.english === english ? { ...w, ...changes } : w)));

  const toggle = (english: string) => {
    const key = wordKey(english);
    setTicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };

  const save = async () => {
    setBusy(true);
    const failed = await familyErrorOf(async () => {
      if (newToSave.length) await addWords(newToSave.map((w) => ({ ...w, hebrew: w.hebrew.trim(), emoji: w.emoji.trim() })));
      await saveWordList({ name: name.trim(), testDate: testDate || null, words: [...ticked] }, list?.id);
    });
    setBusy(false);
    if (failed) setError(failed);
    else onDone();
  };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-display text-lg font-bold text-foreground">{list ? "✏️ עריכת רשימה" : "➕ רשימה חדשה"}</h3>
      {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive">{error}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted-foreground">
          שם הרשימה
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="לדוגמה: מבחן 5 בנובמבר" className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold text-muted-foreground">
          תאריך מבחן (לא חובה)
          <input type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} className={fieldClass} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm font-semibold text-muted-foreground">
        הקלידו מילים, אחת בכל שורה
        <textarea value={typed} onChange={(e) => setTyped(e.target.value)} rows={3} dir="ltr" placeholder={"dog\npencil case"} className={fieldClass} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={addTyped} disabled={!typed.trim()} className={smallButton}>הוספה לרשימה</button>
        {/* Photos are read on this device and never uploaded. */}
        <label className={`cursor-pointer ${smallButton} ${reading ? "pointer-events-none opacity-50" : ""}`}>
          📷 צילום
          <input type="file" accept="image/*" capture="environment" disabled={reading} onChange={(e) => readPhotoFiles(e.target)} className="sr-only" />
        </label>
        <label className={`cursor-pointer ${smallButton} ${reading ? "pointer-events-none opacity-50" : ""}`}>
          🖼️ מהגלריה
          <input type="file" accept="image/*" multiple disabled={reading} onChange={(e) => readPhotoFiles(e.target)} className="sr-only" />
        </label>
        {reading && <span role="status" className="text-sm font-semibold text-muted-foreground">קוראים את התמונה…</span>}
      </div>
      <ReviewScreen rows={[...newRows, ...bankRows]} onToggle={toggle} onEdit={editNew} />
      {/* Stays in reach of the thumb while scrolling a long Word Bank. */}
      <div className="sticky bottom-0 -mx-5 flex flex-wrap gap-3 border-t border-border bg-card px-5 py-3">
        {missingHebrew && <p className="w-full text-sm font-bold text-destructive">מלאו עברית לכל מילה חדשה</p>}
        <button onClick={save} disabled={busy || !name.trim() || ticked.size === 0 || missingHebrew} className={`flex-1 ${primaryButton}`}>שמירת הרשימה</button>
        <button onClick={onDone} disabled={busy} className="rounded-xl bg-muted px-5 py-3 font-bold text-muted-foreground">ביטול</button>
      </div>
    </div>
  );
}

function ListRow({ label, name, detail, mockTest, tricky = [], active, busy, onActivate, onEdit, onDelete }: {
  label: string; name: string; detail: string; mockTest?: string; tricky?: string[]; active: boolean; busy: boolean;
  onActivate(): void; onEdit?(): void; onDelete?(): void;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-2 rounded-xl px-4 py-3 ${active ? "bg-primary/15 ring-2 ring-primary" : "bg-accent/50"}`}>
      <div className="min-w-0 flex-1">
        <p className="font-display font-bold text-foreground">{name}</p>
        <p className="text-sm text-muted-foreground">{detail}</p>
        {mockTest && <p className="text-sm font-semibold text-foreground" dir="ltr">{mockTest}</p>}
        {tricky.length > 0 && <p className="text-sm font-semibold text-foreground" dir="ltr">{`🔁 ${tricky.join(", ")}`}</p>}
      </div>
      {active
        ? <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">פעילה</span>
        : <button onClick={onActivate} disabled={busy} className={smallButton}>הפעלה</button>}
      {onEdit && <button onClick={onEdit} disabled={busy} className={smallButton}>עריכה</button>}
      {onDelete && <button onClick={onDelete} disabled={busy} className={`${smallButton} text-destructive`}>מחיקה</button>}
    </div>
  );
}

/** Settings → Word Lists: a Parent Device prepares lists and picks the Active List. */
export default function WordListsSection() {
  const { family, words, wordLists, activeList, setActiveList, deleteWordList, isTricky, mockTests } = useFamily();
  const [editing, setEditing] = useState<WordList | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (family.role === "child") return null;

  const run = async (command: () => Promise<void>) => {
    setBusy(true);
    setError(await familyErrorOf(command));
    setBusy(false);
  };

  const englishOf = new Map(words.map((w) => [wordKey(w.english), w.english]));
  const trickyIn = (list: WordList) => list.words.filter(isTricky).map((key) => englishOf.get(key) ?? key);
  /** The list's latest Mock Test Result, e.g. "📊 8/10 · 2026-11-01 · ❌ dog, cat". */
  const mockTestOf = (list: WordList) => {
    const result = mockTests[list.id];
    if (!result) return undefined;
    const wrong = result.wrong.map((key) => englishOf.get(key) ?? key);
    return [`📊 ${result.score}/${result.total}`, result.date.slice(0, 10), wrong.length > 0 && `❌ ${wrong.join(", ")}`].filter(Boolean).join(" · ");
  };

  const remove = (list: WordList) => {
    if (window.confirm(`למחוק את הרשימה "${list.name}"?`)) run(() => deleteWordList(list.id));
  };

  return (
    <section aria-label="Word Lists" className="mx-auto mb-8 max-w-2xl rounded-2xl bg-card p-5 shadow-md" dir="rtl">
      <h2 className="mb-3 font-display text-xl font-bold text-foreground">📝 רשימות מילים</h2>

      {family.role === "guest" && <p className="text-muted-foreground">צרו משפחה או הצטרפו עם קוד כדי להכין רשימות מילים למבחן.</p>}

      {family.role === "parent" && editing && (
        <WordListEditor key={editing === "new" ? "new" : editing.id} list={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />
      )}

      {family.role === "parent" && !editing && (
        <div className="flex flex-col gap-2">
          {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive">{error}</p>}
          <ListRow label="All Words" name="🌍 כל המילים" detail={`${words.length} מילים`} active={!activeList} busy={busy}
            onActivate={() => run(() => setActiveList(null))} />
          {wordLists.map((list) => (
            <ListRow key={list.id} label={list.name} name={list.name} busy={busy} active={activeList?.id === list.id} tricky={trickyIn(list)} mockTest={mockTestOf(list)}
              detail={[`${list.words.length} מילים`, list.testDate && `📅 ${list.testDate}`].filter(Boolean).join(" · ")}
              onActivate={() => run(() => setActiveList(list.id))} onEdit={() => setEditing(list)} onDelete={() => remove(list)} />
          ))}
          <button onClick={() => { setError(null); setEditing("new"); }}
            className="mt-2 rounded-2xl border-2 border-dashed border-primary/30 p-4 font-bold text-primary">➕ רשימה חדשה</button>
        </div>
      )}
    </section>
  );
}
