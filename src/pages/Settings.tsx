import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import { wordKey } from "@/family/wordBank";
import { isEnglishWord } from "@/family/rules";
import { ENGLISH_ONLY } from "@/lib/reviewRows";
import { familyErrorOf } from "@/family/transport";
import { VocabWord, getCategoryLabel } from "@/data/learningData";
import { Plus, Trash2, Check, X, Pencil, Volume2, ChevronDown } from "lucide-react";
import { speak } from "@/lib/speech";
import FamilySection from "@/components/FamilySection";
import ChildrenSection from "@/components/ChildrenSection";
import WordListsSection from "@/components/WordListsSection";
import PageTitle from "@/components/PageTitle";
import { PAGE_TITLES } from "@/data/pageTitles";
import Emoji from "@/components/Emoji";

/** A 44px icon button, big enough for a finger. */
const ICON_BUTTON = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg p-1.5";

const EMOJI_QUICK = ["📦", "🎈", "🏀", "🎸", "🌸", "🍕", "✈️", "🚗", "📱", "🎨", "💡", "🧸", "🐕", "🐱", "🐦", "🌳", "⭐", "❤️", "🎵", "🏠", "🍎", "🌈", "👨", "👩", "🧒", "✋", "👁️", "🦁", "🐘", "🎯", "🔥", "💎"];

const NEW_CATEGORY_VALUE = "__new__";

export default function Settings() {
  const { family, words, wordLists, addWords, editWord, deleteWord } = useFamily();
  // A Play Device only plays: it sees the Word Bank but can't change it.
  const readOnly = family.role === "child";
  const [error, setError] = useState<string | null>(null);

  /** Runs a Word Bank command, showing the rule it broke (or a failed save) instead of losing the Parent's change silently. */
  const run = async (command: () => Promise<void>) => {
    const failed = await familyErrorOf(command);
    setError(failed);
    return !failed;
  };

  /** Deletes a Word after warning which Word Lists it will leave. */
  const remove = (english: string) => {
    const inLists = wordLists.filter((l) => l.words.includes(wordKey(english))).map((l) => `"${l.name}"`);
    if (inLists.length && !window.confirm(`"${english}" תימחק גם מהרשימות: ${inLists.join(", ")}. למחוק?`)) return;
    run(() => deleteWord(english));
  };

  const addFormRef = useRef<HTMLDivElement>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addForCategory, setAddForCategory] = useState<string | null>(null);
  const [newEnglish, setNewEnglish] = useState("");
  const [newHebrew, setNewHebrew] = useState("");
  const [newEmoji, setNewEmoji] = useState("📦");
  const [newCategory, setNewCategory] = useState("Custom");
  const [newCustomCategory, setNewCustomCategory] = useState("");
  const [isNewCategory, setIsNewCategory] = useState(false);

  // Edit state
  const [editingWord, setEditingWord] = useState<string | null>(null);
  const [editEnglish, setEditEnglish] = useState("");
  const [editHebrew, setEditHebrew] = useState("");
  const [editEmoji, setEditEmoji] = useState("");

  const categories = [...new Set(words.map((w) => w.category))];

  const openAddForm = (category?: string) => {
    setShowAdd(true);
    setAddForCategory(category || null);
    if (category) {
      setNewCategory(category);
      setIsNewCategory(false);
    } else {
      setNewCategory("Custom");
      setIsNewCategory(false);
    }
    setNewEnglish("");
    setNewHebrew("");
    setNewEmoji("📦");
    setNewCustomCategory("");
    // Scroll to form after state update
    setTimeout(() => {
      addFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  };

  const handleCategorySelect = (value: string) => {
    if (value === NEW_CATEGORY_VALUE) {
      setIsNewCategory(true);
      setNewCategory("");
    } else {
      setIsNewCategory(false);
      setNewCategory(value);
    }
  };

  const effectiveCategory = isNewCategory ? newCustomCategory.trim() : newCategory;
  const notEnglish = (english: string) => !!english.trim() && !isEnglishWord(english);

  const handleAdd = async () => {
    if (!newEnglish.trim() || notEnglish(newEnglish) || !newHebrew.trim() || !effectiveCategory) return;
    const added = await run(() => addWords([{
      english: newEnglish.trim(),
      hebrew: newHebrew.trim(),
      emoji: newEmoji,
      category: effectiveCategory,
    }]));
    if (!added) return;
    setNewEnglish("");
    setNewHebrew("");
    setNewEmoji("📦");
    setShowAdd(false);
    setAddForCategory(null);
    setIsNewCategory(false);
    setNewCustomCategory("");
  };

  const startEdit = (word: { english: string; hebrew: string; emoji: string }) => {
    setEditingWord(word.english);
    setEditEnglish(word.english);
    setEditHebrew(word.hebrew);
    setEditEmoji(word.emoji);
  };

  const saveEdit = async (word: VocabWord) => {
    if (!editEnglish.trim() || notEnglish(editEnglish) || !editHebrew.trim()) return;
    const saved = await run(() => editWord(word.english, {
      english: editEnglish.trim(),
      hebrew: editHebrew.trim(),
      emoji: editEmoji,
      category: word.category,
      difficulty: word.difficulty,
    }));
    if (saved) setEditingWord(null);
  };

  const renderAddForm = () => (
    <motion.div
      ref={addFormRef}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl bg-card p-6 shadow-lg"
    >
      <h3 className="mb-4 font-display text-xl font-bold text-foreground" dir="rtl">
        <Emoji char="➕" /> מילה חדשה {addForCategory && <span className="text-primary">({getCategoryLabel(addForCategory)})</span>}
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block font-body text-sm font-semibold text-muted-foreground">
            מילה באנגלית
          </label>
          <input
            value={newEnglish}
            onChange={(e) => setNewEnglish(e.target.value)}
            placeholder="למשל: Flower"
            className="w-full rounded-xl border border-input bg-background px-4 py-2.5 font-body text-foreground outline-none focus:ring-2 focus:ring-ring"
          />
          {notEnglish(newEnglish) && <p className="mt-1 font-body text-sm font-bold text-destructive" dir="rtl">{ENGLISH_ONLY}</p>}
        </div>
        <div>
          <label className="mb-1 block font-body text-sm font-semibold text-muted-foreground" dir="rtl">
            תרגום לעברית
          </label>
          <input
            value={newHebrew}
            onChange={(e) => setNewHebrew(e.target.value)}
            placeholder="לדוגמה: פרח"
            dir="rtl"
            className="w-full rounded-xl border border-input bg-background px-4 py-2.5 font-body text-foreground outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-2 block font-body text-sm font-semibold text-muted-foreground" dir="rtl">
          בחרו אימוג׳י
        </label>
        <div className="mb-2 flex items-center gap-2">
          <span className="text-3xl"><Emoji char={newEmoji} /></span>
          <input
            value={newEmoji}
            onChange={(e) => setNewEmoji(e.target.value)}
            placeholder="הקלידו או הדביקו אימוג׳י"
            className="w-32 rounded-xl border border-input bg-background px-3 py-2 text-center text-xl outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EMOJI_QUICK.map((e) => (
            <button
              key={e}
              onClick={() => setNewEmoji(e)}
              className={`${ICON_BUTTON} text-xl transition-all ${
                newEmoji === e ? "bg-primary/20 ring-2 ring-primary scale-110" : "bg-muted hover:bg-border"
              }`}
            >
              <Emoji char={e} />
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-1 block font-body text-sm font-semibold text-muted-foreground" dir="rtl">
          קטגוריה
        </label>
        {addForCategory ? (
          <p className="font-body font-bold text-foreground">{getCategoryLabel(addForCategory)}</p>
        ) : (
          <>
            <div className="relative w-full max-w-xs">
              <select
                value={isNewCategory ? NEW_CATEGORY_VALUE : newCategory}
                onChange={(e) => handleCategorySelect(e.target.value)}
                className="w-full appearance-none rounded-xl border border-input bg-background px-4 py-2.5 pr-10 font-body text-foreground outline-none focus:ring-2 focus:ring-ring"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryLabel(cat)}
                  </option>
                ))}
                <option value={NEW_CATEGORY_VALUE}>➕ קטגוריה חדשה...</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            {isNewCategory && (
              <input
                value={newCustomCategory}
                onChange={(e) => setNewCustomCategory(e.target.value)}
                placeholder="שם הקטגוריה החדשה"
                className="mt-2 w-full max-w-xs rounded-xl border border-input bg-background px-4 py-2.5 font-body text-foreground outline-none focus:ring-2 focus:ring-ring"
              />
            )}
          </>
        )}
      </div>

      <div className="mt-5 flex gap-3">
        <button
          onClick={handleAdd}
          disabled={!newEnglish.trim() || notEnglish(newEnglish) || !newHebrew.trim() || !effectiveCategory}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 font-body font-bold text-primary-foreground shadow-md transition-transform hover:scale-105 disabled:opacity-50"
        >
          <Check className="h-4 w-4" /> הוסף
        </button>
        <button
          onClick={() => { setShowAdd(false); setAddForCategory(null); setIsNewCategory(false); }}
          className="flex items-center gap-1.5 rounded-xl bg-muted px-5 py-2.5 font-body font-bold text-muted-foreground transition-transform hover:scale-105"
        >
          <X className="h-4 w-4" /> ביטול
        </button>
      </div>
    </motion.div>
  );

  return (
    <div className="container mx-auto px-4 py-8">
      <PageTitle {...PAGE_TITLES.settings} />
      <p className="mb-6 text-center font-body text-lg text-muted-foreground" dir="rtl">
        {readOnly ? "המילים שההורים הכינו" : "הוסיפו מילים חדשות ותקנו מילים קיימות"}
      </p>

      <FamilySection />

      <ChildrenSection />

      <WordListsSection />

      <p className="mx-auto mb-6 max-w-2xl rounded-2xl bg-card p-4 font-body text-sm text-muted-foreground shadow-md" dir="rtl">
        <span className="font-bold text-primary">{words.length}</span> מילים במאגר
      </p>

      {error && (
        <p role="alert" className="mx-auto mb-6 max-w-2xl rounded-2xl bg-destructive/10 p-4 font-body text-sm font-bold text-destructive">
          {error}
        </p>
      )}

      {/* Add custom word (global) */}
      {!readOnly && <div className="mx-auto mb-8 max-w-2xl">
        {!showAdd ? (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => openAddForm()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-primary/30 bg-card p-4 font-body font-bold text-primary transition-colors hover:border-primary/60"
          >
            <Plus className="h-5 w-5" />
            <span dir="rtl">הוסיפו מילה חדשה</span>
          </motion.button>
        ) : (
          renderAddForm()
        )}
      </div>}

      {/* Word list by category */}
      <div className="mx-auto max-w-2xl space-y-6">
        {categories.map((cat) => {
          const catWords = words.filter((w) => w.category === cat);

          return (
            <div key={cat} className="rounded-2xl bg-card p-5 shadow-md">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-xl font-bold text-foreground">
                    {getCategoryLabel(cat)}
                  </h3>
                  {!readOnly && <button
                    onClick={() => openAddForm(cat)}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors hover:bg-primary/20"
                    title={`הוסף מילה ל-${cat}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>}
                </div>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-bold text-muted-foreground">
                  {catWords.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {catWords.map((word) => {
                  const isEditing = editingWord === word.english;

                  if (isEditing) {
                    return (
                      <div key={word.english} className="flex flex-col gap-2 rounded-xl bg-accent/30 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl"><Emoji char={editEmoji} /></span>
                          <input
                            value={editEmoji}
                            onChange={(e) => setEditEmoji(e.target.value)}
                            aria-label="אימוג׳י"
                            className="min-h-11 w-20 rounded-lg border border-input bg-background px-2 py-1 text-center text-lg outline-none focus:ring-2 focus:ring-ring"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {EMOJI_QUICK.map((e) => (
                            <button
                              key={e}
                              onClick={() => setEditEmoji(e)}
                              className={`min-h-11 min-w-11 rounded p-1 text-lg ${editEmoji === e ? "bg-primary/20 ring-1 ring-primary" : "hover:bg-muted"}`}
                            >
                              <Emoji char={e} />
                            </button>
                          ))}
                        </div>
                        <input
                          value={editEnglish}
                          onChange={(e) => setEditEnglish(e.target.value)}
                          className="min-h-11 rounded-lg border border-input bg-background px-3 py-1.5 font-body text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
                          placeholder="באנגלית"
                        />
                        {notEnglish(editEnglish) && <p className="font-body text-sm font-bold text-destructive" dir="rtl">{ENGLISH_ONLY}</p>}
                        <input
                          value={editHebrew}
                          onChange={(e) => setEditHebrew(e.target.value)}
                          dir="rtl"
                          className="min-h-11 rounded-lg border border-input bg-background px-3 py-1.5 font-body text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
                          placeholder="עברית"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => saveEdit(word)}
                            disabled={!editEnglish.trim() || notEnglish(editEnglish) || !editHebrew.trim()}
                            className="flex min-h-11 items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" /> שמירה
                          </button>
                          <button
                            onClick={() => setEditingWord(null)}
                            className="flex min-h-11 items-center gap-1 rounded-lg bg-muted px-3 py-1.5 text-xs font-bold text-muted-foreground"
                          >
                            <X className="h-3 w-3" /> ביטול
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={word.english}
                      role="group"
                      aria-label={word.english}
                      className="flex items-center gap-3 rounded-xl bg-accent/50 px-4 py-3"
                    >
                      <span className="text-2xl"><Emoji char={word.emoji} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="font-display font-bold text-foreground">{word.english}</p>
                        <p className="text-sm text-muted-foreground" dir="rtl">{word.hebrew}</p>
                      </div>
                      <button
                        onClick={() => speak(word.english)}
                        className={`${ICON_BUTTON} text-muted-foreground transition-colors hover:bg-accent hover:text-foreground`}
                        title="השמע מילה"
                      >
                        <Volume2 className="h-4 w-4" />
                      </button>
                      {!readOnly && <button
                        onClick={() => startEdit(word)}
                        className={`${ICON_BUTTON} text-muted-foreground transition-colors hover:bg-accent hover:text-foreground`}
                        title="ערוך מילה"
                        aria-label={`עריכת המילה ${word.english}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>}
                      {!readOnly && !word.builtIn && (
                        <button
                          onClick={() => remove(word.english)}
                          title="מחק מילה"
                          aria-label={`מחיקת המילה ${word.english}`}
                          className={`${ICON_BUTTON} text-destructive transition-colors hover:bg-destructive/10`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-10 text-center font-body text-sm text-muted-foreground" dir="rtl">
        ציורי המדבקות והאימוג׳י: <a href="https://github.com/microsoft/fluentui-emoji" target="_blank" rel="noreferrer" className="underline" dir="ltr">Fluent Emoji</a> של Microsoft, ברישיון MIT.
      </p>
      <p className="mt-2 text-center font-body text-sm text-muted-foreground" dir="rtl">
        הקול של פנדי:{" "}
        <span dir="ltr">
          <a href="https://github.com/thewh1teagle/pocket-tts-onnx" target="_blank" rel="noreferrer" className="underline">Pocket TTS</a> (Kyutai) with the Hebrew adapter by thewh1teagle, voice from the VCTK Corpus, CC BY 4.0
        </span>
      </p>
    </div>
  );
}
