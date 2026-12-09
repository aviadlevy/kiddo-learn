import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2 } from "lucide-react";
import type { VocabWord } from "@/data/learningData";
import { speak } from "@/lib/speech";
import { useMute } from "@/context/MuteContext";
import Clue from "./Clue";
import { shuffleArray } from "@/lib/shuffle";
import Emoji, { emojify } from "@/components/Emoji";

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
  /** Every wrong letter placed with help, unlike onWrongLetter's first only: its feedback already shows it wrong, so reacting to it gives nothing away. */
  onEachWrongLetter?(): void;
  /** Every slot is filled; `clean` means no wrong letter was ever placed. */
  onComplete(correct: boolean, clean: boolean): void;
  nextLabel: string;
  onNext(): void;
}

/** One Word spelled with letter tiles or the keyboard: the Clue and Hebrew, answer slots, and scrambled letters or a text input. Key it by round so each Word starts fresh. */
export default function SpellingRound({ word, help, keyboard = false, canHear = true, onWrongLetter, onEachWrongLetter, onComplete, nextLabel, onNext }: SpellingRoundProps) {
  const [muted] = useMute();
  const [answer] = useState(() => word.english.toUpperCase().split(""));
  // The slot indices of each word of a phrase.
  const [words] = useState(() => answer.reduce<number[][]>((ws, l, i) => {
    if (l === GAP) ws.push([]);
    else ws[ws.length - 1].push(i);
    return ws;
  }, [[]]).filter((w) => w.length > 0));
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

  // With help, a wrong letter shows for a moment before it is taken back: its slot and the pending take-back.
  const takingBack = useRef<{ slot: number; timer: number } | null>(null);
  useEffect(() => () => window.clearTimeout(takingBack.current?.timer), []);
  // Just under the result panel. Layout ignores the panel's grow-in scale, so this is where its full size ends.
  const resultEnd = useRef<HTMLDivElement>(null);
  // Each Word starts at the top, so its Clue isn't left above the fold by the last Word's result.
  // Braces: newer Chrome's scrollTo returns a Promise, which React would take for a cleanup.
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  // On a phone the result and its next button can sit below the fold.
  useEffect(() => {
    if (showResult) resultEnd.current?.scrollIntoView({ block: "nearest" });
  }, [showResult]);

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
    if (correct && !muted) speak(word.english);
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

    // A wrong letter still showing is taken back now, so a fast tap lands in its slot rather than after it.
    const back = takingBack.current?.slot;
    window.clearTimeout(takingBack.current?.timer);
    takingBack.current = null;
    const without = <T,>(slots: (T | null)[]) => slots.map((v, i) => (i === back ? null : v));
    const newPlaced = without(placed);
    const newPlacedSrc = without(placedSrc);
    const newUsed = new Set(usedIndices);
    if (back !== undefined) newUsed.delete(placedSrc[back]!);
    const newFeedback = without(slotFeedback);

    const nextEmptySlot = newPlaced.indexOf(null);
    if (nextEmptySlot === -1) return;

    const placedLetter = scrambled[scrambledIndex];
    newPlaced[nextEmptySlot] = placedLetter;
    setPlaced(newPlaced);

    newPlacedSrc[nextEmptySlot] = scrambledIndex;
    setPlacedSrc(newPlacedSrc);

    newUsed.add(scrambledIndex);
    setUsedIndices(newUsed);
    setSlotFeedback(newFeedback);

    const isCorrectLetter = placedLetter === answer[nextEmptySlot];
    if (!isCorrectLetter) noteWrongLetter();

    // With help: immediate per-letter feedback
    if (help) {
      newFeedback[nextEmptySlot] = isCorrectLetter ? "correct" : "wrong";
      setSlotFeedback(newFeedback);

      if (!isCorrectLetter) {
        onEachWrongLetter?.();
        // Auto-remove wrong letter after a short delay
        takingBack.current = { slot: nextEmptySlot, timer: window.setTimeout(() => {
          takingBack.current = null;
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
        }, 600) };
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
    // Tapping a wrong letter takes it back now; its pending take-back is moot.
    if (takingBack.current?.slot === slotIndex) {
      window.clearTimeout(takingBack.current.timer);
      takingBack.current = null;
      setSlotFeedback((f) => f.map((v, i) => (i === slotIndex ? null : v)));
    }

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
        <Clue word={word} emojiClass="text-8xl compact:text-5xl" hebrewClass="font-body text-5xl font-bold text-foreground" />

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
      {/* Each word of a phrase wraps as one block, so the gap between words never lands mid-row. */}
      <div role="group" aria-label="תשובה" className="mb-8 flex flex-wrap justify-center gap-x-8 gap-y-2">
        {words.map((slots) => (
        <div key={slots[0]} className="flex flex-wrap justify-center gap-2">
        {slots.map((idx) => {
          const letter = placed[idx];
          // Counted over letters only: a phrase's space is no slot.
          const position = answer.slice(0, idx + 1).filter((l) => l !== GAP).length;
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
              aria-label={letter ? undefined : `אות ${position} מתוך ${scrambled.length}, ריקה`}
              whileTap={letter && !help ? { scale: 0.9 } : {}}
              className={`flex h-14 w-12 items-center justify-center rounded-xl border-2 font-display text-2xl font-bold shadow-sm transition-all ${slotClass}`}
            >
              {letter || "_"}
            </motion.button>
          );
        })}
        </div>
        ))}
      </div>

      {keyboard ? (
        <input
          aria-label="הקלידו את המילה"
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
      <div role="group" aria-label="אותיות" className="mb-8 flex justify-center gap-2 flex-wrap">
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
            {showResult === "wrong" && <p className="mb-1 font-display text-3xl"><Emoji char="😕" /></p>}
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
              <span dir="rtl">{emojify(nextLabel)}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <div ref={resultEnd} aria-hidden />
    </div>
  );
}
