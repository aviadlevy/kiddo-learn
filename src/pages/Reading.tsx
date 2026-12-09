import { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { readingSentences } from "@/data/learningData";
import { speak } from "@/lib/speech";
import { Volume2 } from "lucide-react";
import DifficultySelector from "@/components/DifficultySelector";
import { useDifficulty } from "@/context/DifficultyContext";
import { shuffleArray } from "@/lib/shuffle";
import { useFamily } from "@/family/FamilyStore";
import PageTitle from "@/components/PageTitle";
import { PAGE_TITLES } from "@/data/pageTitles";
import Emoji, { emojify } from "@/components/Emoji";
import { answerPoints } from "@/stickers/points";

// Distractors come only from the sentence's own authored options, so none of them fits it.
function getOptions(sentence: typeof readingSentences[0], count: number): string[] {
  const correct = sentence.missingWord;
  const distractors = shuffleArray(sentence.options.filter((o) => o !== correct)).slice(0, count - 1);
  return shuffleArray([...distractors, correct]);
}

export default function Reading() {
  const { difficulty } = useDifficulty();
  const { recordRound } = useFamily();
  const [shuffledSentences, setShuffledSentences] = useState(() => shuffleArray(readingSentences));
  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [score, setScore] = useState(0);
  const [showResult, setShowResult] = useState(false);

  const sentence = shuffledSentences[current];
  const isFinished = current >= shuffledSentences.length;

  // Difficulty config:
  // easy: 3 options + hebrew hint
  // medium: 4 options + hebrew hint
  // hard: 6 options, no hebrew hint
  // expert: type the answer (no options), no hebrew hint
  const isExpert = difficulty === "expert";
  const showHebrew = difficulty === "easy" || difficulty === "medium";
  const optionCount = difficulty === "easy" ? 3 : difficulty === "medium" ? 4 : 6;

  const options = useMemo(
    // After the last sentence there is none left; the finished screen renders instead.
    () => (isExpert || !sentence ? [] : getOptions(sentence, optionCount)),
    [sentence, isExpert, optionCount]
  );

  const checkAnswer = (answer: string) => {
    return answer.toLowerCase().trim() === sentence.missingWord.toLowerCase();
  };

  const handleSelect = (option: string) => {
    if (selected) return;
    setSelected(option);
    setShowResult(true);
    const right = checkAnswer(option);
    recordRound("reading", right ? answerPoints(difficulty) : 0);
    if (right) setScore((s) => s + 1);
  };

  const handleTypedSubmit = () => {
    if (!typed.trim()) return;
    setSelected(typed.trim());
    setShowResult(true);
    const right = checkAnswer(typed);
    recordRound("reading", right ? answerPoints(difficulty) : 0);
    if (right) setScore((s) => s + 1);
  };

  const isCorrect = selected ? checkAnswer(selected) : false;

  const handleNext = () => {
    setCurrent((c) => c + 1);
    setSelected(null);
    setShowResult(false);
    setTyped("");
  };

  const handleRestart = () => {
    setShuffledSentences(shuffleArray(readingSentences));
    setCurrent(0);
    setSelected(null);
    setShowResult(false);
    setScore(0);
    setTyped("");
  };

  if (isFinished) {
    return (
      <div className="container mx-auto flex min-h-[60vh] flex-col items-center justify-center px-4 py-8">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="flex flex-col items-center gap-6 rounded-3xl bg-card p-12 shadow-xl"
        >
          <span className="text-8xl"><Emoji char="🎉" /></span>
          <h2 className="font-display text-4xl font-bold text-foreground">
            !כל הכבוד
          </h2>
          <p className="font-body text-2xl text-muted-foreground" dir="rtl">
            ניקוד: <span dir="ltr">{score} / {shuffledSentences.length}</span> <Emoji char="⭐" />
          </p>
          <div className="flex gap-2">
            {Array.from({ length: score }).map((_, i) => (
              <motion.span
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="text-3xl"
              >
                <Emoji char="⭐" />
              </motion.span>
            ))}
          </div>
          <button
            onClick={handleRestart}
            className="rounded-xl bg-primary px-8 py-3 font-display text-xl font-bold text-primary-foreground shadow-md transition-transform hover:scale-105"
          >
            <Emoji char="🔄" /> נסו שוב
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <PageTitle {...PAGE_TITLES.reading} />
      <p className="mb-4 text-center font-body text-lg text-muted-foreground" dir="rtl">
        {isExpert ? "הקלידו את המילה הנכונה להשלמת המשפט" : "בחרו את המילה הנכונה להשלמת המשפט"}
      </p>

      <DifficultySelector />

      <div className="mb-4 text-center font-body text-sm text-muted-foreground">
        {current + 1} / {shuffledSentences.length} &nbsp; | &nbsp; <Emoji char="⭐" /> {score}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -50 }}
          className="mx-auto max-w-lg"
        >
          <div className="rounded-3xl bg-card p-8 shadow-xl">
            <div className="mb-2 flex items-center justify-center gap-2">
              <p className="text-center font-display text-2xl font-bold text-foreground sm:text-3xl">
                {sentence.sentence.replace("___", "______")}
              </p>
              <button
                type="button"
                aria-label="השמעת המשפט"
                // Says "something" for the blank so listening never gives the answer away.
                onClick={() => speak(sentence.sentence.replace("___", "something"), 0.75)}
                className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-fun-blue text-card shadow transition-transform hover:scale-110"
              >
                <Volume2 className="h-6 w-6" />
              </button>
            </div>
            {showHebrew && (
              <p className="mb-6 text-center font-body text-base text-muted-foreground" dir="rtl">
                {sentence.hebrew}
              </p>
            )}
            {!showHebrew && <div className="mb-6" />}

            {isExpert ? (
              /* Expert: type the answer */
              <div className="flex flex-col items-center gap-3">
                <input
                  aria-label="הקלידו את המילה החסרה"
                  autoCapitalize="off"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  lang="en"
                  dir="ltr"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleTypedSubmit()}
                  placeholder="הקלידו את המילה החסרה"
                  disabled={!!selected}
                  className="w-full rounded-xl border-2 border-input bg-background px-4 py-3 text-center font-display text-xl font-bold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring disabled:opacity-60"
                  autoFocus
                />
                {!selected && (
                  <button
                    onClick={handleTypedSubmit}
                    disabled={!typed.trim()}
                    className="rounded-xl bg-primary px-6 py-2.5 font-body font-bold text-primary-foreground shadow-md transition-transform hover:scale-105 disabled:opacity-50"
                  >
                    בדיקה ✓
                  </button>
                )}
              </div>
            ) : (
              /* Multiple choice */
              <div className={`grid gap-3 ${optionCount > 4 ? "grid-cols-3" : "grid-cols-2"}`}>
                {options.map((option) => {
                  let optionStyle = "bg-muted text-foreground hover:bg-border";
                  if (showResult && option === sentence.missingWord) {
                    optionStyle = "bg-fun-green text-card";
                  } else if (showResult && option === selected && !isCorrect) {
                    optionStyle = "bg-destructive text-destructive-foreground";
                  }

                  return (
                    <motion.button
                      key={option}
                      whileHover={!selected ? { scale: 1.05 } : {}}
                      whileTap={!selected ? { scale: 0.95 } : {}}
                      onClick={() => handleSelect(option)}
                      disabled={!!selected}
                      className={`rounded-xl px-3 py-3 font-display text-base font-bold shadow-sm transition-colors sm:text-lg ${optionStyle}`}
                    >
                      {option}
                    </motion.button>
                  );
                })}
              </div>
            )}

            {showResult && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 flex flex-col items-center gap-3"
              >
                <p className={`font-display text-xl font-bold ${isCorrect ? "text-fun-green" : "text-destructive"}`}>
                  {emojify(isCorrect ? "!🎉 מצוין" : `❌ התשובה הנכונה: ${sentence.missingWord}`)}
                </p>
                <button
                  onClick={handleNext}
                  className="min-h-11 rounded-xl bg-primary px-6 py-2 font-body font-bold text-primary-foreground shadow-md transition-transform hover:scale-105"
                >
                  הבא ◀
                </button>
              </motion.div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
