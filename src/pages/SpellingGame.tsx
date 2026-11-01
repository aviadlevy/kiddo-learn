import { useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import { useDifficulty } from "@/context/DifficultyContext";
import { getCategoryLabel } from "@/data/learningData";
import { speak } from "@/lib/speech";
import { RotateCcw, Trophy, Volume2 } from "lucide-react";
import ActiveListBanner from "@/components/ActiveListBanner";
import DifficultySelector from "@/components/DifficultySelector";
import CollapsibleSection from "@/components/CollapsibleSection";

/** A phrase's space is a fixed gap; every other slot starts empty. */
const GAP = " ";
const emptySlots = (answer: string[]) => answer.map((l) => (l === GAP ? GAP : null));

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function SpellingGame() {
  const { trickyPractice } = useFamily();
  // A fresh game when Tricky Practice starts or ends, so Words come from the right pool.
  return <SpellingBoard key={String(trickyPractice)} />;
}

function SpellingBoard() {
  const { difficulty } = useDifficulty();
  const isEasyMode = difficulty === "easy" || difficulty === "medium";
  const { activeWords, trickyWords, trickyPractice, recordAnswer } = useFamily();
  const words = trickyPractice ? trickyWords : activeWords;
  const categories = ["All", ...new Set(words.map((w) => w.category))];
  const [category, setCategory] = useState("All");

  const filteredWords = useMemo(
    () => category === "All" ? words : words.filter((w) => w.category === category),
    [category, words]
  );

  const pickWord = useCallback(() => {
    const pool = shuffleArray(filteredWords);
    const word = pool[0];
    if (!word) return null;
    const letters = word.english.toUpperCase().split("");
    return {
      word,
      scrambled: shuffleArray(letters.filter((l) => l !== GAP)),
      answer: letters,
    };
  }, [filteredWords]);

  const [current, setCurrent] = useState(() => pickWord());
  const [placed, setPlaced] = useState<(string | null)[]>(() => (current ? emptySlots(current.answer) : []));
  const [placedSrc, setPlacedSrc] = useState<(number | null)[]>(() =>
    current ? new Array(current.answer.length).fill(null) : []
  );
  const [usedIndices, setUsedIndices] = useState<Set<number>>(new Set());
  const [score, setScore] = useState(0);
  const [total, setTotal] = useState(0);
  const [showResult, setShowResult] = useState<"correct" | "wrong" | null>(null);
  const [streak, setStreak] = useState(0);
  // Only the first wrong letter in a round is a Mistake.
  const [madeMistake, setMadeMistake] = useState(false);
  // Per-slot feedback for easy/medium: "correct" | "wrong" | null
  const [slotFeedback, setSlotFeedback] = useState<(string | null)[]>(() =>
    current ? new Array(current.answer.length).fill(null) : []
  );

  const nextWord = useCallback(() => {
    const next = pickWord();
    setCurrent(next);
    setPlaced(next ? emptySlots(next.answer) : []);
    setPlacedSrc(next ? new Array(next.answer.length).fill(null) : []);
    setSlotFeedback(next ? new Array(next.answer.length).fill(null) : []);
    setUsedIndices(new Set());
    setShowResult(null);
    setMadeMistake(false);
  }, [pickWord]);

  const handleRestart = () => {
    setScore(0);
    setTotal(0);
    setStreak(0);
    nextWord();
  };

  const handleCategoryChange = (cat: string) => {
    setCategory(cat);
    setTimeout(() => {
      setScore(0);
      setTotal(0);
      setStreak(0);
    }, 0);
  };

  // Place a scrambled letter into the next empty slot
  const handleScrambledClick = (scrambledIndex: number) => {
    if (!current || showResult) return;
    if (usedIndices.has(scrambledIndex)) return;

    const nextEmptySlot = placed.indexOf(null);
    if (nextEmptySlot === -1) return;

    const placedLetter = current.scrambled[scrambledIndex];
    const newPlaced = [...placed];
    newPlaced[nextEmptySlot] = placedLetter;
    setPlaced(newPlaced);

    const newPlacedSrc = [...placedSrc];
    newPlacedSrc[nextEmptySlot] = scrambledIndex;
    setPlacedSrc(newPlacedSrc);

    setUsedIndices(new Set([...usedIndices, scrambledIndex]));

    const isCorrectLetter = placedLetter === current.answer[nextEmptySlot];
    if (!isCorrectLetter && !madeMistake) {
      setMadeMistake(true);
      recordAnswer(current.word.english, false);
    }

    // Easy/medium: immediate per-letter feedback
    if (isEasyMode) {
      const newFeedback = [...slotFeedback];
      newFeedback[nextEmptySlot] = isCorrectLetter ? "correct" : "wrong";
      setSlotFeedback(newFeedback);

      if (!isCorrectLetter) {
        // Auto-remove wrong letter after a short delay
        setTimeout(() => {
          setPlaced((prev) => {
            const p = [...prev];
            p[nextEmptySlot] = null;
            return p;
          });
          setPlacedSrc((prev) => {
            const p = [...prev];
            p[nextEmptySlot] = null;
            return p;
          });
          setUsedIndices((prev) => {
            const s = new Set(prev);
            s.delete(scrambledIndex);
            return s;
          });
          setSlotFeedback((prev) => {
            const f = [...prev];
            f[nextEmptySlot] = null;
            return f;
          });
        }, 600);
        return;
      }
    }

    // Check if word is complete
    if (newPlaced.every((l) => l !== null)) {
      const attempt = newPlaced.join("");
      const correct = current.answer.join("");
      setTotal((t) => t + 1);
      if (attempt === correct) {
        if (!madeMistake) recordAnswer(current.word.english, true);
        setScore((s) => s + 1);
        setStreak((s) => s + 1);
        setShowResult("correct");
        speak(current.word.english);
      } else {
        setStreak(0);
        setShowResult("wrong");
      }
    }
  };

  // Remove a placed letter
  const handlePlacedClick = (slotIndex: number) => {
    if (!current || showResult) return;
    if (placed[slotIndex] === null) return;
    // In easy mode, correct letters are locked
    if (isEasyMode && slotFeedback[slotIndex] === "correct") return;

    const srcIndex = placedSrc[slotIndex];

    const newPlaced = [...placed];
    newPlaced[slotIndex] = null;
    setPlaced(newPlaced);

    const newPlacedSrc = [...placedSrc];
    newPlacedSrc[slotIndex] = null;
    setPlacedSrc(newPlacedSrc);

    if (srcIndex !== null) {
      const newUsed = new Set(usedIndices);
      newUsed.delete(srcIndex);
      setUsedIndices(newUsed);
    }
  };

  if (filteredWords.length < 1) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <h1 className="mb-4 font-display text-4xl font-bold text-foreground">✏️ Spelling</h1>
        <p className="font-body text-lg text-muted-foreground" dir="rtl">
          צריך לפחות מילה אחת פעילה כדי לשחק. הפעילו מילים בהגדרות.
        </p>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="mb-2 text-center font-display text-4xl font-bold text-foreground">
        ✏️ Spelling Game
      </h1>
      <p className="mb-4 text-center font-body text-lg text-muted-foreground" dir="rtl">
        אייתו את המילה לפי התמונה
      </p>

      <ActiveListBanner />

      <DifficultySelector />

      <CollapsibleSection storageKey="ui-category-open" label="קטגוריה">
        <div className="flex flex-wrap justify-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                handleCategoryChange(cat);
                setTimeout(() => nextWord(), 0);
              }}
              className={`rounded-full px-4 py-2 font-body text-sm font-semibold transition-colors ${
                category === cat
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "bg-muted text-muted-foreground hover:bg-border"
              }`}
            >
              {getCategoryLabel(cat)}
            </button>
          ))}
        </div>
      </CollapsibleSection>

      {/* Stats bar */}
      <div className="mx-auto mb-6 flex max-w-xl items-center justify-between rounded-2xl bg-card p-4 shadow-md">
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          ניקוד: <span className="font-bold text-primary">{score}/{total}</span>
        </p>
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          רצף: <span className="font-bold text-primary">{streak} 🔥</span>
        </p>
        <button
          onClick={handleRestart}
          className="flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 font-body text-sm font-bold text-muted-foreground transition-transform hover:scale-105"
        >
          <RotateCcw className="h-4 w-4" />
          <span dir="rtl">התחל מחדש</span>
        </button>
      </div>

      {/* Word display */}
      <div className="mx-auto max-w-md">
        <motion.div
          key={current.word.english}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mb-8 flex flex-col items-center gap-3"
        >
          {/* The Clue: the emoji, or the Hebrew for a Word with no emoji */}
          <span role="img" aria-label="Clue" dir="rtl" className={current.word.emoji ? "text-8xl" : "font-body text-5xl font-bold text-foreground"}>
            {current.word.emoji || current.word.hebrew}
          </span>

          {/* Hebrew hint */}
          {current.word.emoji && (
            <p className="font-body text-xl font-semibold text-muted-foreground" dir="rtl">
              {current.word.hebrew}
            </p>
          )}

          {/* Audio button */}
          <button
            onClick={() => speak(current.word.english)}
            className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-body font-bold text-primary-foreground shadow-md transition-transform hover:scale-105"
          >
            <Volume2 className="h-5 w-5" />
            <span>השמע</span>
          </button>
        </motion.div>

        {/* Answer slots */}
        <div role="group" aria-label="Answer" className="mb-8 flex justify-center gap-2 flex-wrap">
          {placed.map((letter, idx) => {
            if (current.answer[idx] === GAP) return <span key={idx} aria-hidden className="w-6" />;
            const feedback = slotFeedback[idx];
            const slotClass = letter
              ? showResult === "correct"
                ? "border-fun-green bg-fun-green/20 text-fun-green"
                : showResult === "wrong"
                ? "border-destructive bg-destructive/20 text-destructive"
                : feedback === "correct"
                ? "border-fun-green bg-fun-green/20 text-fun-green"
                : feedback === "wrong"
                ? "border-destructive bg-destructive/20 text-destructive animate-shake"
                : "border-primary bg-primary/10 text-primary cursor-pointer hover:bg-primary/20"
              : "border-border bg-muted/50 text-transparent";

            return (
              <motion.button
                key={idx}
                onClick={() => handlePlacedClick(idx)}
                whileTap={letter && !isEasyMode ? { scale: 0.9 } : {}}
                className={`flex h-14 w-12 items-center justify-center rounded-xl border-2 font-display text-2xl font-bold shadow-sm transition-all ${slotClass}`}
              >
                {letter || "_"}
              </motion.button>
            );
          })}
        </div>

        {/* Scrambled letters */}
        <div role="group" aria-label="Letters" className="mb-8 flex justify-center gap-2 flex-wrap">
          {current.scrambled.map((letter, idx) => {
            const isUsed = usedIndices.has(idx);
            return (
              <motion.button
                key={idx}
                onClick={() => handleScrambledClick(idx)}
                whileTap={!isUsed ? { scale: 0.9 } : {}}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={`flex h-14 w-12 items-center justify-center rounded-xl border-2 font-display text-2xl font-bold shadow-sm transition-all ${
                  isUsed
                    ? "border-border bg-muted/30 text-muted-foreground/30"
                    : "border-accent bg-card text-foreground cursor-pointer hover:border-primary hover:shadow-md hover:scale-105"
                }`}
                disabled={isUsed || !!showResult}
              >
                {letter}
              </motion.button>
            );
          })}
        </div>

        {/* Result feedback */}
        <AnimatePresence>
          {showResult && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className={`mx-auto mb-6 max-w-sm rounded-2xl p-6 text-center shadow-lg ${
                showResult === "correct"
                  ? "bg-fun-green/20 border-2 border-fun-green"
                  : "bg-destructive/20 border-2 border-destructive"
              }`}
            >
              <p className="mb-1 font-display text-3xl">
                {showResult === "correct" ? "🎉" : "😕"}
              </p>
              <p
                className={`mb-1 font-display text-xl font-bold ${
                  showResult === "correct" ? "text-fun-green" : "text-destructive"
                }`}
                dir="rtl"
              >
                {showResult === "correct" ? "מצוין!" : "לא נכון..."}
              </p>
              {showResult === "wrong" && (
                <p className="mb-3 font-body text-lg font-bold text-foreground">
                  {current.answer.join("")}
                </p>
              )}
              <button
                onClick={nextWord}
                className="rounded-xl bg-primary px-6 py-3 font-body font-bold text-primary-foreground shadow-md transition-transform hover:scale-105"
              >
                <span dir="rtl">▶ מילה הבאה</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
