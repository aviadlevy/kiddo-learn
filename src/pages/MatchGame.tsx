import { useState, useCallback, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import { useLevelWords } from "@/family/levels";
import { useDifficulty } from "@/context/DifficultyContext";
import { getCategoryLabel } from "@/data/learningData";
import { speak } from "@/lib/speech";
import { useMute } from "@/context/MuteContext";
import { RotateCcw, Volume2, Check, X } from "lucide-react";
import ActiveListBanner from "@/components/ActiveListBanner";
import DifficultySelector from "@/components/DifficultySelector";
import CollapsibleSection from "@/components/CollapsibleSection";
import { shuffleArray } from "@/lib/shuffle";
import PageTitle from "@/components/PageTitle";
import { PAGE_TITLES } from "@/data/pageTitles";
import type { Level } from "@/family/rules";
import RoundEndMoment from "@/guide/RoundEndMoment";
import { tilt } from "@/guide/reaction";
import { emojify } from "@/components/Emoji";
import { matchPoints } from "@/stickers/points";

const MIN_WORDS = 2;
/** How a wrong pair helps, by Difficulty: whether it says the English Word, and after how many Mistakes on a Word in a round its answer shows. */
const WRONG_PAIR_HELP: Record<Level, { saysWord: boolean; showAnswerAfter: number }> = {
  easy: { saysWord: true, showAnswerAfter: 1 },
  medium: { saysWord: true, showAnswerAfter: 2 },
  hard: { saysWord: true, showAnswerAfter: Infinity },
  expert: { saysWord: false, showAnswerAfter: Infinity },
};
const WRONG_FLASH_MS = 800;
const ANSWER_SHOWN_MS = 1500;

export default function MatchGame() {
  const { trickyPractice } = useFamily();
  const { difficulty } = useDifficulty();
  // A fresh game when Tricky Practice or the Difficulty changes, so rounds draw from the right Words.
  return <MatchBoard key={`${trickyPractice}-${difficulty}`} />;
}

function MatchBoard() {
  const [muted] = useMute();
  const { trickyWords, trickyPractice, recordAnswer, recordRound } = useFamily();
  const { difficulty } = useDifficulty();
  const levelWords = useLevelWords();
  const words = trickyPractice ? trickyWords : levelWords;
  const wordsIn = useCallback(
    (cat: string) => cat === "All" ? words : words.filter((w) => w.category === cat),
    [words]
  );
  // Only categories with enough Words to play are offered.
  const categories = ["All", ...new Set(words.map((w) => w.category))].filter((cat) => cat === "All" || wordsIn(cat).length >= MIN_WORDS);
  const [picked, setCategory] = useState("All");
  // A picked category can drop below MIN_WORDS while playing (a Word stops being Tricky, the list changes): play All then.
  const category = categories.includes(picked) ? picked : "All";
  const filteredWords = useMemo(() => wordsIn(category), [wordsIn, category]);
  const [hint, setHint] = useState(false);

  const ROUND_SIZE = 5;

  // Takes the category, so picking one deals from it right away instead of from the one before.
  const buildRound = useCallback((cat: string) => {
    const pool = shuffleArray(wordsIn(cat));
    const selected = pool.slice(0, Math.min(ROUND_SIZE, pool.length));
    return {
      words: selected,
      shuffledHebrew: shuffleArray(selected.map((w) => ({ english: w.english, hebrew: w.hebrew }))),
    };
  }, [wordsIn]);

  const [round, setRound] = useState(() => buildRound(category));
  const [selectedEnglish, setSelectedEnglish] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrongPair, setWrongPair] = useState<{ english: string; hebrew: string } | null>(null);
  // Mistakes per English Word this round, and the Word whose correct Hebrew is highlighted.
  const [mistakes, setMistakes] = useState<Record<string, number>>({});
  const [shownAnswer, setShownAnswer] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [totalRounds, setTotalRounds] = useState(0);
  const [moves, setMoves] = useState(0);
  // The pending wrong-pair check, cancelled when a new round starts so it can't clear a selection made there.
  const pendingCheck = useRef<ReturnType<typeof setTimeout>>();

  const isRoundComplete = matched.size === round.words.length;

  const startNewRound = (cat: string) => {
    clearTimeout(pendingCheck.current);
    setRound(buildRound(cat));
    setSelectedEnglish(null);
    setMatched(new Set());
    setWrongPair(null);
    setMistakes({});
    setShownAnswer(null);
    setHint(false);
  };

  const handleRestart = (cat = category) => {
    setScore(0);
    setTotalRounds(0);
    setMoves(0);
    startNewRound(cat);
  };

  const handleNextRound = () => {
    setTotalRounds((t) => t + 1);
    startNewRound(category);
  };

  const handleEnglishClick = (english: string) => {
    if (matched.has(english) || wrongPair) return;
    // Tapping the Word whose answer shows says it again, also under Mute (Match's only "say it again"); it stays picked.
    if (english === shownAnswer) {
      speak(english);
      return;
    }
    setHint(false);
    setShownAnswer(null);
    setSelectedEnglish(english === selectedEnglish ? null : english);
    if (!muted) speak(english);
  };

  const handleHebrewClick = (hebrew: string, correctEnglish: string) => {
    if (wrongPair) return;
    if (!selectedEnglish) {
      if (!matched.has(correctEnglish)) setHint(true);
      return;
    }
    if (matched.has(correctEnglish)) return;

    setMoves((m) => m + 1);

    if (selectedEnglish === correctEnglish) {
      recordAnswer(correctEnglish, true, difficulty);
      if (matched.size + 1 === round.words.length) {
        // This round's pairings: one per pair, plus each wrong one.
        const roundMoves = round.words.length + Object.values(mistakes).reduce((sum, n) => sum + n, 0);
        recordRound("match", matchPoints(difficulty, round.words.length, roundMoves));
      }
      setMatched((prev) => new Set([...prev, correctEnglish]));
      setScore((s) => s + 1);
      setSelectedEnglish(null);
      setShownAnswer(null);
    } else {
      // A wrong pairing is a Mistake on the English Word, even when its answer gets shown.
      recordAnswer(selectedEnglish, false, difficulty);
      tilt();
      clearTimeout(pendingCheck.current); // a wrong pair while an answer shows restarts its time
      const help = WRONG_PAIR_HELP[difficulty];
      if (help.saysWord && !muted) speak(selectedEnglish);
      const english = selectedEnglish;
      setMistakes((prev) => ({ ...prev, [english]: (prev[english] ?? 0) + 1 }));
      const showAnswer = (mistakes[english] ?? 0) + 1 >= help.showAnswerAfter;
      setWrongPair({ english: selectedEnglish, hebrew });
      if (showAnswer) setShownAnswer(selectedEnglish);
      // The English stays selected while its answer shows, so the Child makes the match.
      pendingCheck.current = setTimeout(() => {
        setWrongPair(null);
        if (!showAnswer) return setSelectedEnglish(null);
        pendingCheck.current = setTimeout(() => setShownAnswer(null), ANSWER_SHOWN_MS - WRONG_FLASH_MS);
      }, WRONG_FLASH_MS);
    }
  };

  if (filteredWords.length < MIN_WORDS) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <PageTitle {...PAGE_TITLES.match} className="mb-4" />
        {/* In Tricky Practice the toggle stays here, so the Child can go back to the whole list. */}
        {trickyPractice && <ActiveListBanner />}
        <p className="font-body text-lg text-muted-foreground" dir="rtl">
          {trickyPractice
            ? emojify(`במשחק ההתאמה צריך לפחות ${MIN_WORDS} מילים מאתגרות. לחצו על 🔁 כדי לשחק בכל המילים.`)
            : `צריך לפחות ${MIN_WORDS} מילים כדי לשחק. בחרו קטגוריה אחרת, או הוסיפו מילים לרשימה הפעילה ב״רשימות מילים״ שבהגדרות.`}
        </p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 pb-4 pt-2 sm:py-8">
      <PageTitle {...PAGE_TITLES.match} />
      <p className="mb-1 text-center font-body text-lg text-muted-foreground compact:text-base sm:mb-4" dir="rtl">
        התאימו את המילה באנגלית לתרגום בעברית
      </p>

      <ActiveListBanner />

      <DifficultySelector />

      <CollapsibleSection storageKey="ui-category-open" label="קטגוריה">
        <div className="flex flex-wrap justify-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setCategory(cat);
                handleRestart(cat);
              }}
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
          ניקוד: <span className="font-bold text-primary">{score}</span>
        </p>
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          מהלכים: <span className="font-bold text-primary">{moves}</span>
        </p>
        <button
          onClick={() => handleRestart()}
          className="flex min-h-11 items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 font-body text-sm font-bold text-muted-foreground transition-transform hover:scale-105"
        >
          <RotateCcw className="h-4 w-4" />
          <span dir="rtl">התחל מחדש</span>
        </button>
      </div>

      {hint && (
        <p role="status" aria-label="קודם באנגלית" className="mx-auto mb-4 max-w-xl rounded-2xl bg-accent/15 px-4 py-3 text-center font-body font-bold text-foreground" dir="rtl">
          קודם בוחרים מילה באנגלית, ואז את התרגום שלה בעברית
        </p>
      )}

      {/* Round complete */}
      <AnimatePresence>
        {isRoundComplete && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="mx-auto mb-8 max-w-md rounded-3xl bg-gradient-to-br from-primary to-accent p-8 text-center shadow-xl"
          >
            {/* The cheering is the end-of-round moment's; this card only leads on. */}
            <h2 className="mb-4 font-display text-2xl font-bold text-primary-foreground" dir="rtl">
              התאמתם את כל הזוגות!
            </h2>
            <button
              onClick={handleNextRound}
              className="rounded-xl bg-card px-6 py-3 font-body font-bold text-primary shadow-md transition-transform hover:scale-105"
            >
              <span dir="rtl">סיבוב הבא ◀</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Outside the card: AnimatePresence would bring an exiting card's moment back, already closed, at the next round's end. */}
      {isRoundComplete && <RoundEndMoment />}

      {/* Game board */}
      <div className="mx-auto max-w-2xl grid grid-cols-2 gap-6">
        {/* English column */}
        <div role="group" aria-label="אנגלית" className="space-y-3">
          <h3 className="text-center font-display text-lg font-bold text-primary">אנגלית</h3>
          {round.words.map((word) => {
            const isMatched = matched.has(word.english);
            const isSelected = selectedEnglish === word.english;
            const isWrong = wrongPair?.english === word.english;

            return (
              <motion.button
                key={word.english}
                onClick={() => handleEnglishClick(word.english)}
                aria-pressed={isSelected}
                whileTap={!isMatched ? { scale: 0.95 } : {}}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 font-display text-lg font-bold shadow-sm transition-all ${
                  isMatched
                    ? "bg-fun-green/20 border-2 border-fun-green text-fun-green"
                    : isWrong
                    ? "bg-destructive/20 border-2 border-destructive text-destructive animate-shake"
                    : isSelected
                    ? "bg-primary text-primary-foreground border-2 border-primary shadow-lg scale-105"
                    : "bg-card border-2 border-border text-foreground hover:border-primary/50 hover:shadow-md cursor-pointer"
                }`}
              >
                <span lang="en" className="min-w-0 long-word">{word.english}</span>
                {isMatched && <Check className="h-5 w-5" />}
              </motion.button>
            );
          })}
        </div>

        {/* Hebrew column */}
        <div role="group" aria-label="עברית" className="space-y-3">
          <h3 className="text-center font-display text-lg font-bold text-accent" dir="rtl">עברית</h3>
          {round.shuffledHebrew.map((item) => {
            const isMatched = matched.has(item.english);
            const isWrong = wrongPair?.hebrew === item.hebrew && !isMatched;
            const isShownAnswer = shownAnswer === item.english && !isMatched;

            return (
              <motion.button
                key={item.english}
                onClick={() => handleHebrewClick(item.hebrew, item.english)}
                data-answer={isShownAnswer ? "shown" : undefined}
                whileTap={!isMatched ? { scale: 0.95 } : {}}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 font-body text-lg font-bold shadow-sm transition-all ${
                  isMatched
                    ? "bg-fun-green/20 border-2 border-fun-green text-fun-green"
                    : isWrong
                    ? "bg-destructive/20 border-2 border-destructive text-destructive"
                    : isShownAnswer
                    ? "bg-card border-2 border-fun-green text-foreground ring-4 ring-fun-green/40 animate-pulse motion-reduce:animate-none cursor-pointer"
                    : "bg-card border-2 border-border text-foreground hover:border-accent/50 hover:shadow-md cursor-pointer"
                }`}
                dir="rtl"
              >
                <span>{item.hebrew}</span>
                {isMatched && <Check className="h-5 w-5" />}
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}