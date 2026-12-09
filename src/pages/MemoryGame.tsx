import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { speak, speakHebrew } from "@/lib/speech";
import { useMute } from "@/context/MuteContext";
import { RotateCcw, Trophy } from "lucide-react";
import { useDifficulty } from "@/context/DifficultyContext";
import { useLevelWords } from "@/family/levels";
import { useFamily } from "@/family/FamilyStore";
import ActiveListBanner from "@/components/ActiveListBanner";
import DifficultySelector from "@/components/DifficultySelector";
import { shuffleArray } from "@/lib/shuffle";
import PageTitle from "@/components/PageTitle";
import { PAGE_TITLES } from "@/data/pageTitles";
import Emoji from "@/components/Emoji";
import { MEMORY_POINTS } from "@/stickers/points";

interface MemoryCard {
  id: string;
  type: "english" | "hebrew";
  display: string;
  emoji?: string;
  matchKey: string;
}

const PAIR_COUNTS = [4, 6, 8, 13];

export default function MemoryGame() {
  const { difficulty } = useDifficulty();
  // A fresh game when the Difficulty changes, so the cards come from the right Words.
  return <MemoryBoard key={difficulty} />;
}

function MemoryBoard() {
  const [muted] = useMute();
  const words = useLevelWords();
  const { difficulty } = useDifficulty();
  const showEmoji = difficulty === "easy" || difficulty === "medium";
  // Lovable's picker, capped at the number of Words there are.
  const pairCounts = [...new Set(PAIR_COUNTS.map((p) => Math.min(p, words.length)))];
  const [pairCount, setPairCount] = useState(() => Math.min(6, words.length));
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [gameComplete, setGameComplete] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  // The pending match/mismatch check, cancelled on restart so it can't write into the new game.
  const pendingCheck = useRef<ReturnType<typeof setTimeout>>();
  const { recordRound } = useFamily();

  const buildCards = useCallback((pairs: number) => {
    const cardPairs = shuffleArray(words).slice(0, pairs).flatMap((w): MemoryCard[] => [
      { id: `english-${w.english}`, type: "english", display: w.english, emoji: w.emoji, matchKey: w.english },
      { id: `hebrew-${w.english}`, type: "hebrew", display: w.hebrew, matchKey: w.english },
    ]);
    return shuffleArray(cardPairs);
  }, [words]);

  const startGame = useCallback((pairs: number) => {
    clearTimeout(pendingCheck.current);
    setPairCount(pairs);
    setCards(buildCards(pairs));
    setFlipped([]);
    setMatched(new Set());
    setMoves(0);
    setGameComplete(false);
    setIsChecking(false);
  }, [buildCards]);

  useEffect(() => {
    startGame(pairCount);
  }, []);

  // Memory records nothing: no Mistakes and no correct answers.
  const handleFlip = (cardId: string) => {
    if (isChecking) return;
    if (flipped.includes(cardId)) return;
    if (matched.has(cardId)) return;

    const newFlipped = [...flipped, cardId];
    setFlipped(newFlipped);

    const card = cards.find((c) => c.id === cardId);
    if (card && !muted) (card.type === "english" ? speak : speakHebrew)(card.display);

    if (newFlipped.length === 2) {
      setMoves((m) => m + 1);
      setIsChecking(true);

      const [first, second] = newFlipped.map((id) => cards.find((c) => c.id === id)!);

      if (first.matchKey === second.matchKey && first.id !== second.id) {
        // Match found
        pendingCheck.current = setTimeout(() => {
          // No other card can turn while this pair is checked, so `matched` is current here.
          const next = new Set([...matched, first.id, second.id]);
          setMatched(next);
          if (next.size === cards.length) {
            setGameComplete(true);
            recordRound("memory", MEMORY_POINTS);
          }
          setFlipped([]);
          setIsChecking(false);
        }, 600);
      } else {
        // No match
        pendingCheck.current = setTimeout(() => {
          setFlipped([]);
          setIsChecking(false);
        }, 900);
      }
    }
  };

  if (words.length < 2) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <PageTitle {...PAGE_TITLES.memory} className="mb-4" />
        <p className="font-body text-lg text-muted-foreground" dir="rtl">
          צריך לפחות 2 מילים כדי לשחק. הוסיפו מילים לרשימה הפעילה ב״רשימות מילים״ שבהגדרות.
        </p>
      </div>
    );
  }

  const gridCols =
    pairCount <= 8
      ? "grid-cols-4"
      : "grid-cols-4 sm:grid-cols-5 lg:grid-cols-6";

  return (
    <div className="container mx-auto px-4 py-8">
      <PageTitle {...PAGE_TITLES.memory} />
      <p className="mb-4 text-center font-body text-lg text-muted-foreground" dir="rtl">
        מצאו זוגות – מילה באנגלית והתרגום שלה
      </p>

      <ActiveListBanner />

      <DifficultySelector />

      {/* Pair count picker */}
      <div className="mx-auto mb-6 flex max-w-xl flex-wrap items-center justify-center gap-2">
        {pairCounts.map((pairs) => (
          <button
            key={pairs}
            onClick={() => startGame(pairs)}
            className={`min-h-11 rounded-xl px-4 py-2 font-body text-sm font-bold transition-all ${
              pairCount === pairs
                ? "bg-primary text-primary-foreground shadow-md scale-105"
                : "bg-muted text-muted-foreground hover:bg-border"
            }`}
          >
            <span dir="rtl">{pairs} זוגות</span>
          </button>
        ))}
      </div>

      {/* Stats bar */}
      <div className="mx-auto mb-6 flex max-w-xl items-center justify-between rounded-2xl bg-card p-4 shadow-md" dir="rtl">
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          מהלכים: <span className="font-bold text-primary">{moves}</span>
        </p>
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          זוגות: <span dir="ltr"><span className="font-bold text-primary">{matched.size / 2}</span> / {pairCount}</span>
        </p>
        <button
          onClick={() => startGame(pairCount)}
          className="flex min-h-11 items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 font-body text-sm font-bold text-muted-foreground transition-transform hover:scale-105"
        >
          <RotateCcw className="h-4 w-4" />
          <span dir="rtl">התחל מחדש</span>
        </button>
      </div>

      {/* Game complete overlay */}
      <AnimatePresence>
        {gameComplete && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="mx-auto mb-8 max-w-md rounded-3xl bg-gradient-to-br from-primary to-accent p-8 text-center shadow-xl"
          >
            <Trophy className="mx-auto mb-3 h-16 w-16 text-secondary" />
            <h2 className="mb-2 font-display text-3xl font-bold text-primary-foreground">
              !כל הכבוד
            </h2>
            <p className="mb-4 font-body text-lg text-primary-foreground/80" dir="rtl">
              סיימתם ב-<span className="font-bold">{moves}</span> מהלכים!
            </p>
            <button
              onClick={() => startGame(pairCount)}
              className="rounded-xl bg-card px-6 py-3 font-body font-bold text-primary shadow-md transition-transform hover:scale-105"
            >
              <span dir="rtl"><Emoji char="🔄" /> שחקו שוב</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Card grid */}
      <div role="group" aria-label="קלפים" className={`mx-auto max-w-2xl grid ${gridCols} gap-3`}>
        {cards.map((card) => {
          const isFlipped = flipped.includes(card.id) || matched.has(card.id);
          const isMatched = matched.has(card.id);

          return (
            <motion.button
              key={card.id}
              onClick={() => handleFlip(card.id)}
              whileTap={!isFlipped ? { scale: 0.95 } : {}}
              className={`relative aspect-square rounded-2xl font-body font-bold transition-all duration-300 ${
                isMatched
                  ? "bg-fun-green/20 border-2 border-fun-green shadow-sm"
                  : isFlipped
                  ? "bg-card border-2 border-primary shadow-lg"
                  : "bg-gradient-to-br from-primary to-accent border-2 border-primary/20 shadow-md hover:shadow-lg hover:scale-[1.03] cursor-pointer"
              }`}
              layout
            >
              {/* Each face flips in as it shows; no exit animation, so a card's face is there the moment it turns. */}
              {isFlipped ? (
                  <motion.div
                    key="front"
                    initial={{ rotateY: 90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="flex h-full w-full flex-col items-center justify-center gap-1 p-2"
                  >
                    {card.type === "english" ? (
                      <>
                        {showEmoji && card.emoji && <span className="text-2xl sm:text-3xl"><Emoji char={card.emoji} /></span>}
                        <span lang="en" className="max-w-full font-display text-sm sm:text-lg text-primary leading-tight text-center long-word">
                          {card.display}
                        </span>
                      </>
                    ) : (
                      <span className="text-sm sm:text-lg text-foreground leading-tight text-center" dir="rtl">
                        {card.display}
                      </span>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="back"
                    initial={{ rotateY: -90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="flex h-full w-full items-center justify-center"
                  >
                    <span className="text-3xl sm:text-4xl text-primary-foreground"><Emoji char="❓" /></span>
                  </motion.div>
                )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
