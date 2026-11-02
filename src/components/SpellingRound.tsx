import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2 } from "lucide-react";
import type { VocabWord } from "@/data/learningData";
import { speak } from "@/lib/speech";
import Clue from "./Clue";

export function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A phrase's space is a fixed gap; every other slot starts empty. */
const GAP = " ";

interface SpellingRoundProps {
  word: VocabWord;
  /** Per-letter feedback, with wrong letters taken back and right ones locked. */
  help: boolean;
  /** Typed with the keyboard instead of letter tiles. */
  keyboard?: boolean;
  /** Offers a button that says the Word aloud. */
  canHear?: boolean;
  /** The first wrong letter placed in this round. */
  onWrongLetter?(): void;
  /** Every slot is filled; `clean` means no wrong letter was ever placed. */
  onComplete(correct: boolean, clean: boolean): void;
  nextLabel: string;
  onNext(): void;
}

/** One Word spelled with letter tiles or the keyboard: the Clue and Hebrew, answer slots, and scrambled letters or a text input. Key it by round so each Word starts fresh. */
export default function SpellingRound({ word, help, keyboard = false, canHear = true, onWrongLetter, onComplete, nextLabel, onNext }: SpellingRoundProps) {
  const [answer] = useState(() => word.english.toUpperCase().split(""));
  const [scrambled] = useState(() => shuffleArray(answer.filter((l) => l !== GAP)));
  const [placed, setPlaced] = useState<(string | null)[]>(() => answer.map((l) => (l === GAP ? GAP : null)));
  // The keyboard input keeps exactly what was typed; the slots are derived from it.
  const [typed, setTyped] = useState("");
  const [placedSrc, setPlacedSrc] = useState<(number | null)[]>(() => new Array(answer.length).fill(null));
  const [usedIndices, setUsedIndices] = useState<Set<number>>(new Set());
  const [showResult, setShowResult] = useState<"correct" | "wrong" | null>(null);
  // Only the first wrong letter in a round is a Mistake.
  const [madeMistake, setMadeMistake] = useState(false);
  // Per-slot feedback with help: "correct" | "wrong" | null
  const [slotFeedback, setSlotFeedback] = useState<(string | null)[]>(() => new Array(answer.length).fill(null));

  const noteWrongLetter = () => {
    if (madeMistake) return;
    setMadeMistake(true);
    onWrongLetter?.();
  };

  /** Ends the round once every slot is filled; `clean` means no wrong letter was ever placed. */
  const finishIfFull = (next: (string | null)[], clean: boolean) => {
    if (next.some((l) => l === null)) return;
    const correct = next.join("") === answer.join("");
    onComplete(correct, clean);
    setShowResult(correct ? "correct" : "wrong");
    if (correct) speak(word.english);
  };

  // Fill the slots with the typed letters in order; a phrase's space stays a fixed gap, so typed spaces are skipped.
  const handleTyped = (text: string) => {
    if (showResult) return;
    setTyped(text);
    const letters = text.toUpperCase().replace(/\s/g, "").split("");
    let k = 0;
    const next = answer.map((l) => (l === GAP ? GAP : letters[k++] ?? null));
    const wrong = next.some((l, i) => l !== null && l !== answer[i]);
    setPlaced(next);
    if (wrong) noteWrongLetter();
    finishIfFull(next, !madeMistake && !wrong);
  };

  // Place a scrambled letter into the next empty slot
  const handleScrambledClick = (scrambledIndex: number) => {
    if (showResult) return;
    if (usedIndices.has(scrambledIndex)) return;

    const nextEmptySlot = placed.indexOf(null);
    if (nextEmptySlot === -1) return;

    const placedLetter = scrambled[scrambledIndex];
    const newPlaced = [...placed];
    newPlaced[nextEmptySlot] = placedLetter;
    setPlaced(newPlaced);

    const newPlacedSrc = [...placedSrc];
    newPlacedSrc[nextEmptySlot] = scrambledIndex;
    setPlacedSrc(newPlacedSrc);

    setUsedIndices(new Set([...usedIndices, scrambledIndex]));

    const isCorrectLetter = placedLetter === answer[nextEmptySlot];
    if (!isCorrectLetter) noteWrongLetter();

    // With help: immediate per-letter feedback
    if (help) {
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

    finishIfFull(newPlaced, !madeMistake && isCorrectLetter);
  };

  // Remove a placed letter
  const handlePlacedClick = (slotIndex: number) => {
    // Typed letters are taken back with the keyboard.
    if (showResult || keyboard) return;
    if (placed[slotIndex] === null) return;
    // With help, correct letters are locked
    if (help && slotFeedback[slotIndex] === "correct") return;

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

  return (
    <div className="mx-auto max-w-md">
      <motion.div
        key={word.english}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mb-8 flex flex-col items-center gap-3"
      >
        <Clue word={word} emojiClass="text-8xl" hebrewClass="font-body text-5xl font-bold text-foreground" />

        {/* Hebrew hint */}
        {word.emoji && (
          <p className="font-body text-xl font-semibold text-muted-foreground" dir="rtl">
            {word.hebrew}
          </p>
        )}

        {/* Audio button */}
        {canHear && (
          <button
            onClick={() => speak(word.english)}
            className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 font-body font-bold text-primary-foreground shadow-md transition-transform hover:scale-105"
          >
            <Volume2 className="h-5 w-5" />
            <span>השמע</span>
          </button>
        )}
      </motion.div>

      {/* Answer slots */}
      <div role="group" aria-label="Answer" className="mb-8 flex justify-center gap-2 flex-wrap">
        {placed.map((letter, idx) => {
          if (answer[idx] === GAP) return <span key={idx} aria-hidden className="w-6" />;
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
              whileTap={letter && !help ? { scale: 0.9 } : {}}
              className={`flex h-14 w-12 items-center justify-center rounded-xl border-2 font-display text-2xl font-bold shadow-sm transition-all ${slotClass}`}
            >
              {letter || "_"}
            </motion.button>
          );
        })}
      </div>

      {keyboard ? (
        <input
          aria-label="Type the word"
          autoFocus
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          lang="en"
          dir="ltr"
          value={typed}
          onChange={(e) => handleTyped(e.target.value)}
          readOnly={!!showResult}
          className="mx-auto mb-8 block w-full max-w-xs rounded-xl border-2 border-accent bg-card px-4 py-3 text-center font-display text-2xl font-bold uppercase tracking-widest text-foreground shadow-sm focus:border-primary focus:outline-none"
        />
      ) : (
      <div role="group" aria-label="Letters" className="mb-8 flex justify-center gap-2 flex-wrap">
        {scrambled.map((letter, idx) => {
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
      )}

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
                {answer.join("")}
              </p>
            )}
            <button
              onClick={onNext}
              className="rounded-xl bg-primary px-6 py-3 font-body font-bold text-primary-foreground shadow-md transition-transform hover:scale-105"
            >
              <span dir="rtl">{nextLabel}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
