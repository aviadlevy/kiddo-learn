import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { letters } from "@/data/learningData";
import { speak, speakLetterAndWord } from "@/lib/speech";
import { Volume2 } from "lucide-react";
import DifficultySelector from "@/components/DifficultySelector";
import { useDifficulty } from "@/context/DifficultyContext";
import { shuffleArray } from "@/lib/shuffle";
import { useFamily } from "@/family/FamilyStore";

const funColors = [
  "bg-fun-pink", "bg-fun-blue", "bg-fun-orange", "bg-fun-green",
  "bg-primary", "bg-secondary",
];

export default function Letters() {
  const { difficulty } = useDifficulty();
  const { recordRound } = useFamily();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  // Expert: shuffle letters
  const displayLetters = useMemo(
    () => (difficulty === "expert" ? shuffleArray(letters) : letters),
    [difficulty]
  );

  const selected = selectedIdx !== null ? displayLetters[selectedIdx] : null;

  // A letter counts as one round per visit, so tapping it again doesn't swamp Daily Activity.
  const opened = useRef(new Set<string>());
  const open = (i: number) => {
    setSelectedIdx(i);
    const { upper } = displayLetters[i];
    if (opened.current.has(upper)) return;
    opened.current.add(upper);
    recordRound("letters");
  };

  // Difficulty affects what's shown, and Listen speaks only what's shown:
  // easy: letter + emoji + word on the card
  // medium: letter + emoji on the card; the word once opened
  // hard: letter only on the card; emoji and word once opened
  // expert: shuffled, letter only; once opened, emoji but no word

  const showWordOnCard = difficulty === "easy";
  const showEmojiOnCard = difficulty === "easy" || difficulty === "medium";
  const showWordInModal = difficulty === "easy" || difficulty === "medium" || difficulty === "hard";
  const showEmojiInModal = true;

  useEffect(() => {
    if (selected) {
      if (difficulty === "easy" || difficulty === "medium") {
        speakLetterAndWord(selected.lower, selected.word);
      } else {
        speak(selected.lower);
      }
    }
  }, [selectedIdx]);

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="mb-2 text-center font-display text-4xl font-bold text-foreground">
        🔤 ABC Letters
      </h1>
      <p className="mb-4 text-center font-body text-lg text-muted-foreground" dir="rtl">
        לחצו על אות כדי לשמוע ולראות אותה!
      </p>

      <DifficultySelector />

      <div className="mx-auto grid max-w-4xl grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-9">
        {displayLetters.map((letter, i) => (
          <motion.button
            key={`${letter.upper}-${i}`}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => open(i)}
            className={`flex aspect-square flex-col items-center justify-center rounded-xl ${
              funColors[i % funColors.length]
            } font-display text-3xl font-bold text-card shadow-md transition-shadow hover:shadow-lg sm:text-4xl`}
          >
            {letter.upper}
            {showEmojiOnCard && (
              <span className="text-lg sm:text-xl">{letter.emoji}</span>
            )}
            {showWordOnCard && (
              <span className="font-body text-[10px] leading-tight sm:text-xs">{letter.word}</span>
            )}
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
            onClick={() => setSelectedIdx(null)}
          >
            <motion.div
              initial={{ scale: 0.5, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: "spring", bounce: 0.4 }}
              className="flex w-full max-w-sm flex-col items-center gap-6 rounded-3xl bg-card p-10 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-4">
                <span className="font-display text-8xl font-bold text-primary">
                  {selected.upper}
                </span>
                <span className="font-display text-8xl font-bold text-fun-pink">
                  {selected.lower}
                </span>
              </div>
              {showEmojiInModal && <span className="text-7xl">{selected.emoji}</span>}
              {showWordInModal && (
                <p className="font-display text-3xl font-bold text-foreground">
                  {selected.word}
                </p>
              )}

              <button
                onClick={() => (showWordInModal ? speakLetterAndWord(selected.lower, selected.word, 0.7) : speak(selected.lower, 0.7))}
                className="flex items-center gap-2 rounded-full bg-fun-blue px-5 py-2.5 font-body font-bold text-card shadow-md transition-transform hover:scale-105"
              >
                <Volume2 className="h-5 w-5" />
                Listen 🔊
              </button>

              <div className="flex gap-3">
                <button
                  onClick={() => setSelectedIdx(Math.max(0, (selectedIdx ?? 0) - 1))}
                  className="rounded-xl bg-muted px-4 py-2 font-body font-bold text-foreground transition-colors hover:bg-border"
                  disabled={selectedIdx === 0}
                >
                  ◀ Previous
                </button>
                <button
                  onClick={() => setSelectedIdx(null)}
                  className="rounded-xl bg-primary px-4 py-2 font-body font-bold text-primary-foreground"
                >
                  ✕ Close
                </button>
                <button
                  onClick={() => setSelectedIdx(Math.min(displayLetters.length - 1, (selectedIdx ?? 0) + 1))}
                  className="rounded-xl bg-muted px-4 py-2 font-body font-bold text-foreground transition-colors hover:bg-border"
                  disabled={selectedIdx === displayLetters.length - 1}
                >
                  Next ▶
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
