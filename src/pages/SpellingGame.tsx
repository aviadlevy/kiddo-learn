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
import PageTitle from "@/components/PageTitle";
import { PAGE_TITLES } from "@/data/pageTitles";
import RoundEndMoment from "@/guide/RoundEndMoment";
import Peek from "@/guide/Peek";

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
  // The round whose Word was just spelled right: its cheer (and any Sticker) shows after the Word, never during it.
  const [wonRound, setWonRound] = useState(-1);
  // Wrong letters (with help) and wrongly spelled Words this game: each one peeks Pandi. Not Mistakes, which count once per Word.
  const [wrongTries, setWrongTries] = useState(0);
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
      setWonRound(round);
      setWrongTries(0); // hides a wrong-letter peek still up, so it never stacks on the cheer
      if (clean) recordAnswer(current!.english, true, difficulty);
      setScore((s) => s + 1);
      setStreak((s) => s + 1);
    } else {
      setWrongTries((n) => n + 1);
      setStreak(0);
    }
  };

  if (filteredWords.length < 1) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <PageTitle {...PAGE_TITLES.spelling} className="mb-4" />
        <p className="font-body text-lg text-muted-foreground" dir="rtl">
          צריך לפחות מילה אחת כדי לשחק. בחרו קטגוריה אחרת, או הוסיפו מילים לרשימה הפעילה ב״רשימות מילים״ שבהגדרות.
        </p>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div className="container mx-auto px-4 pb-4 pt-2 sm:py-8">
      <PageTitle {...PAGE_TITLES.spelling} />
      <p className="mb-1 text-center font-body text-lg text-muted-foreground compact:text-base sm:mb-4" dir="rtl">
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
        onEachWrongLetter={() => setWrongTries((n) => n + 1)}
        onComplete={handleComplete}
        nextLabel="מילה הבאה ◀"
        onNext={() => nextWord()}
      />
      {/* A right Word ends its round with Pandi's cheering peek; the full moment shows only to reveal a Sticker. */}
      {wonRound === round && <RoundEndMoment withoutSticker="peek" />}
      <Peek count={wrongTries} lifted />
    </div>
  );
}
