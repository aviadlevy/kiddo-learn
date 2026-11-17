import { useEffect, useMemo, useRef, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
  const location = useLocation();
  const navigate = useNavigate();
  // The open letter lives in its own history entry, so browser Back closes the pop-up and stays on Letters.
  const selectedIdx: number | null = (location.state as { letter?: number } | null)?.letter ?? null;
  const pushedEntry = useRef(false);
  const show = (i: number) => {
    if (selectedIdx === null) pushedEntry.current = true;
    navigate(location.pathname, { replace: selectedIdx !== null, state: { letter: i } });
  };
  // An entry opened before a reload isn't ours to pop: Back from it would leave Letters.
  const close = () => {
    if (pushedEntry.current) navigate(-1);
    else navigate(location.pathname, { replace: true, state: null });
    pushedEntry.current = false;
  };

  // Expert: shuffle letters
  const displayLetters = useMemo(
    () => (difficulty === "expert" ? shuffleArray(letters) : letters),
    [difficulty]
  );

  const selected = selectedIdx !== null ? displayLetters[selectedIdx] : null;

  // A letter counts as one round per visit, so tapping it again doesn't swamp Daily Activity.
  const opened = useRef(new Set<string>());
  const tile = useRef<HTMLElement | null>(null);
  const open = (i: number, button: HTMLElement) => {
    if (selectedIdx === null) tile.current = button;
    show(i);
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
      if (showWordInModal) {
        speakLetterAndWord(selected.lower, selected.word);
      } else {
        speak(selected.lower);
      }
    }
  }, [selectedIdx]);

  // Like a dialog: Escape closes it, and focus goes back to the tile that opened it.
  const isOpen = selectedIdx !== null;
  useEffect(() => {
    if (!isOpen) {
      tile.current?.focus();
      tile.current = null;
      return;
    }
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  /** Keeps Tab inside the pop-up, wrapping from its last button to its first and back. */
  const trapTab = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Tab") return;
    const buttons = e.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled)");
    const [first, last] = [buttons[0], buttons[buttons.length - 1]];
    if (document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };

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
            onClick={(e) => open(i, e.currentTarget)}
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
            className="fixed inset-0 z-50 flex overflow-y-auto bg-foreground/40 p-4"
            onClick={close}
          >
            <motion.div
              initial={{ scale: 0.5, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: "spring", bounce: 0.4 }}
              role="dialog"
              aria-modal="true"
              aria-label={`האות ${selected.upper}`}
              className="m-auto flex w-full max-w-sm flex-col items-center gap-6 rounded-3xl bg-card p-6 shadow-2xl sm:p-10 [@media(max-height:480px)]:gap-2 [@media(max-height:480px)]:p-4"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={trapTab}
            >
              <div className="flex items-center gap-4">
                <span className="font-display text-8xl font-bold text-primary [@media(max-height:480px)]:text-6xl">
                  {selected.upper}
                </span>
                <span className="font-display text-8xl font-bold text-fun-pink [@media(max-height:480px)]:text-6xl">
                  {selected.lower}
                </span>
              </div>
              {showEmojiInModal && <span className="text-7xl [@media(max-height:480px)]:text-5xl">{selected.emoji}</span>}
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
                השמעה 🔊
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => show(Math.max(0, (selectedIdx ?? 0) - 1))}
                  className="rounded-xl bg-muted px-3 py-2 font-body font-bold text-foreground transition-colors hover:bg-border"
                  disabled={selectedIdx === 0}
                >
                  ◀ הקודם
                </button>
                <button
                  autoFocus
                  onClick={close}
                  className="rounded-xl bg-primary px-3 py-2 font-body font-bold text-primary-foreground"
                >
                  ✕ סגירה
                </button>
                <button
                  onClick={() => show(Math.min(displayLetters.length - 1, (selectedIdx ?? 0) + 1))}
                  className="rounded-xl bg-muted px-3 py-2 font-body font-bold text-foreground transition-colors hover:bg-border"
                  disabled={selectedIdx === displayLetters.length - 1}
                >
                  הבא ▶
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
