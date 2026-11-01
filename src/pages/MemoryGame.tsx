import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { letters } from "@/data/learningData";
import { speak } from "@/lib/speech";
import { RotateCcw, Trophy } from "lucide-react";

interface MemoryCard {
  id: string;
  type: "letter" | "word";
  letter: string;
  display: string;
  emoji?: string;
  matchKey: string;
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const GRID_SIZES = [
  { label: "קל (4 זוגות)", pairs: 4 },
  { label: "בינוני (6 זוגות)", pairs: 6 },
  { label: "קשה (8 זוגות)", pairs: 8 },
  { label: "מומחה (13 זוגות)", pairs: 13 },
];

export default function MemoryGame() {
  const [pairCount, setPairCount] = useState(6);
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const [gameComplete, setGameComplete] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const buildCards = useCallback((pairs: number) => {
    const selected = shuffleArray(letters).slice(0, pairs);
    const cardPairs: MemoryCard[] = [];

    selected.forEach((l) => {
      cardPairs.push({
        id: `letter-${l.upper}`,
        type: "letter",
        letter: l.upper,
        display: `${l.upper} ${l.lower}`,
        matchKey: l.upper,
      });
      cardPairs.push({
        id: `word-${l.upper}`,
        type: "word",
        letter: l.upper,
        display: l.word,
        emoji: l.emoji,
        matchKey: l.upper,
      });
    });

    return shuffleArray(cardPairs);
  }, []);

  const startGame = useCallback((pairs: number) => {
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

  const handleFlip = (cardId: string) => {
    if (isChecking) return;
    if (flipped.includes(cardId)) return;
    if (matched.has(cardId)) return;

    const newFlipped = [...flipped, cardId];
    setFlipped(newFlipped);

    const card = cards.find((c) => c.id === cardId);
    if (card?.type === "word") {
      speak(card.display);
    } else if (card?.type === "letter") {
      speak(card.letter.toLowerCase());
    }

    if (newFlipped.length === 2) {
      setMoves((m) => m + 1);
      setIsChecking(true);

      const [first, second] = newFlipped.map((id) => cards.find((c) => c.id === id)!);

      if (first.matchKey === second.matchKey && first.id !== second.id) {
        // Match found
        setTimeout(() => {
          setMatched((prev) => {
            const next = new Set(prev);
            next.add(first.id);
            next.add(second.id);
            if (next.size === cards.length) {
              setGameComplete(true);
            }
            return next;
          });
          setFlipped([]);
          setIsChecking(false);
        }, 600);
      } else {
        // No match
        setTimeout(() => {
          setFlipped([]);
          setIsChecking(false);
        }, 900);
      }
    }
  };

  const gridCols =
    pairCount <= 4
      ? "grid-cols-4"
      : pairCount <= 6
      ? "grid-cols-4 sm:grid-cols-4"
      : pairCount <= 8
      ? "grid-cols-4 sm:grid-cols-4"
      : "grid-cols-4 sm:grid-cols-5 lg:grid-cols-6";

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="mb-2 text-center font-display text-4xl font-bold text-foreground">
        🧠 Memory Game
      </h1>
      <p className="mb-6 text-center font-body text-lg text-muted-foreground" dir="rtl">
        מצאו זוגות – אות והמילה שמתחילה בה
      </p>

      {/* Difficulty selector */}
      <div className="mx-auto mb-6 flex max-w-xl flex-wrap items-center justify-center gap-2">
        {GRID_SIZES.map((s) => (
          <button
            key={s.pairs}
            onClick={() => startGame(s.pairs)}
            className={`rounded-xl px-4 py-2 font-body text-sm font-bold transition-all ${
              pairCount === s.pairs
                ? "bg-primary text-primary-foreground shadow-md scale-105"
                : "bg-muted text-muted-foreground hover:bg-border"
            }`}
          >
            <span dir="rtl">{s.label}</span>
          </button>
        ))}
      </div>

      {/* Stats bar */}
      <div className="mx-auto mb-6 flex max-w-xl items-center justify-between rounded-2xl bg-card p-4 shadow-md">
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          מהלכים: <span className="font-bold text-primary">{moves}</span>
        </p>
        <p className="font-body text-sm text-muted-foreground" dir="rtl">
          זוגות: <span className="font-bold text-primary">{matched.size / 2}</span> / {pairCount}
        </p>
        <button
          onClick={() => startGame(pairCount)}
          className="flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 font-body text-sm font-bold text-muted-foreground transition-transform hover:scale-105"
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
              <span dir="rtl">🔄 שחקו שוב</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Card grid */}
      <div className={`mx-auto max-w-2xl grid ${gridCols} gap-3`}>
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
              <AnimatePresence mode="wait">
                {isFlipped ? (
                  <motion.div
                    key="front"
                    initial={{ rotateY: 90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: 90, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex h-full w-full flex-col items-center justify-center gap-1 p-2"
                  >
                    {card.type === "letter" ? (
                      <span className="text-3xl sm:text-4xl font-display text-primary">
                        {card.display}
                      </span>
                    ) : (
                      <>
                        <span className="text-2xl sm:text-3xl">{card.emoji}</span>
                        <span className="text-xs sm:text-sm text-foreground leading-tight text-center">
                          {card.display}
                        </span>
                      </>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="back"
                    initial={{ rotateY: -90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    exit={{ rotateY: -90, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex h-full w-full items-center justify-center"
                  >
                    <span className="text-3xl sm:text-4xl text-primary-foreground">❓</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}