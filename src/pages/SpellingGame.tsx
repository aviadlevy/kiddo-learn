import { useState } from "react";
import { useFamily } from "@/family/FamilyStore";
import { useDifficulty } from "@/context/DifficultyContext";
import { getCategoryLabel, VocabWord } from "@/data/learningData";
import { RotateCcw } from "lucide-react";
import ActiveListBanner from "@/components/ActiveListBanner";
import DifficultySelector from "@/components/DifficultySelector";
import CollapsibleSection from "@/components/CollapsibleSection";
import SpellingRound from "@/components/SpellingRound";
import { shuffleArray } from "@/lib/shuffle";

export default function SpellingGame() {
  const { trickyPractice } = useFamily();
  // A fresh game when Tricky Practice starts or ends, so Words come from the right pool.
  return <SpellingBoard key={String(trickyPractice)} />;
}

const pickWord = (pool: VocabWord[]): VocabWord | null => shuffleArray(pool)[0] ?? null;

function SpellingBoard() {
  const { difficulty } = useDifficulty();
  const isEasyMode = difficulty === "easy" || difficulty === "medium";
  const { activeWords, trickyWords, trickyPractice, recordAnswer, recordRound } = useFamily();
  const words = trickyPractice ? trickyWords : activeWords;
  const categories = ["All", ...new Set(words.map((w) => w.category))];
  const [category, setCategory] = useState("All");
  const wordsIn = (cat: string) => (cat === "All" ? words : words.filter((w) => w.category === cat));
  const filteredWords = wordsIn(category);

  const [current, setCurrent] = useState(() => pickWord(filteredWords));
  // Counts rounds, so the same Word twice in a row still starts a fresh round.
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(0);

  const nextWord = (pool = filteredWords) => {
    setCurrent(pickWord(pool));
    setRound((r) => r + 1);
  };

  const resetScore = () => {
    setScore(0);
    setTotal(0);
    setStreak(0);
  };

  const handleRestart = () => {
    resetScore();
    nextWord();
  };

  const handleCategoryChange = (cat: string) => {
    setCategory(cat);
    resetScore();
    nextWord(wordsIn(cat));
  };

  const handleComplete = (correct: boolean, clean: boolean) => {
    recordRound("spelling");
    setTotal((t) => t + 1);
    if (correct) {
      if (clean) recordAnswer(current!.english, true, difficulty);
      setScore((s) => s + 1);
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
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
    <div className="container mx-auto px-4 pb-4 pt-2 sm:py-8">
      <h1 className="mb-2 text-center font-display text-4xl font-bold text-foreground compact:text-3xl">
        ✏️ Spelling Game
      </h1>
      <p className="mb-1 text-center font-body text-lg text-muted-foreground sm:mb-4" dir="rtl">
        אייתו את המילה לפי התמונה
      </p>

      <ActiveListBanner />

      <DifficultySelector />

      <CollapsibleSection storageKey="ui-category-open" label="קטגוריה">
        <div className="flex flex-wrap justify-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => handleCategoryChange(cat)}
              className={`min-h-11 rounded-full px-4 py-2 font-body text-sm font-semibold transition-colors ${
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
      <div className="mx-auto mb-3 flex max-w-xl items-center justify-between rounded-2xl bg-card px-4 py-1.5 shadow-md sm:mb-6 sm:py-4" dir="rtl">
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          ניקוד: <span className="font-bold text-primary">{score}/{total}</span>
        </p>
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          רצף: <span className="font-bold text-primary">{streak} 🔥</span>
        </p>
        <button
          onClick={handleRestart}
          className="flex min-h-11 items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 font-body text-sm font-bold text-muted-foreground transition-transform hover:scale-105"
        >
          <RotateCcw className="h-4 w-4" />
          <span dir="rtl">התחל מחדש</span>
        </button>
      </div>

      <SpellingRound
        key={round}
        word={current}
        help={isEasyMode}
        keyboard={difficulty === "expert"}
        onWrongLetter={() => recordAnswer(current.english, false, difficulty)}
        onComplete={handleComplete}
        nextLabel="מילה הבאה ◀"
        onNext={() => nextWord()}
      />
    </div>
  );
}
