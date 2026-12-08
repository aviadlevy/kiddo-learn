import { useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { letters } from "@/data/learningData";
import { speak, speakLetterAndWord } from "@/lib/speech";
import { useMute } from "@/context/MuteContext";
import { Volume2 } from "lucide-react";
import DifficultySelector from "@/components/DifficultySelector";
import { useDifficulty } from "@/context/DifficultyContext";
import { shuffleArray } from "@/lib/shuffle";
import { useFamily } from "@/family/FamilyStore";
import PageTitle from "@/components/PageTitle";
import { PAGE_TITLES } from "@/data/pageTitles";
import Emoji from "@/components/Emoji";

const funColors = [
  "bg-fun-pink", "bg-fun-blue", "bg-fun-orange", "bg-fun-green",
  "bg-primary", "bg-secondary",
];

export default function Letters() {
  const [muted] = useMute();
  const { difficulty } = useDifficulty();
  const { recordRound } = useFamily();
  // Expert: shuffle letters
  const displayLetters = useMemo(
    () => (difficulty === "expert" ? shuffleArray(letters) : letters),
    [difficulty]
  );

  const location = useLocation();
  const navigate = useNavigate();
  // The open letter lives in its own history entry, so browser Back closes the pop-up and stays on Letters.
  // It keeps the letter, not its place: expert reshuffles the letters whenever the page is reloaded.
  const openLetter = (location.state as { letter?: unknown } | null)?.letter;
  const found = displayLetters.findIndex((l) => l.upper === openLetter);
  const selectedIdx = found === -1 ? null : found;
  const show = (i: number) =>
    navigate(location.pathname, { replace: selectedIdx !== null, state: { letter: displayLetters[i].upper } });
  // An open letter's entry is only ever pushed on top of plain Letters (even when restored by a reload), so closing pops back to it.
  const close = () => navigate(-1);

  const selected = selectedIdx !== null ? displayLetters[selectedIdx] : null;

  // A letter counts as one round per visit, so tapping it again doesn't swamp Daily Activity.
  const opened = useRef(new Set<string>());
  const open = (i: number) => {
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
    if (selected && !muted) {
      if (showWordInModal) {
        speakLetterAndWord(selected.lower, selected.word);
      } else {
        speak(selected.lower);
      }
    }
  }, [selectedIdx]);

  // Like a modal dialog: Escape closes it, Tab can't reach the page behind it (even after a disabled ◀/▶ dropped focus),
  // and on close focus goes back to the tile of the letter last shown.
  const tiles = useRef<(HTMLElement | null)[]>([]);
  const dialog = useRef<HTMLDivElement>(null);
  const lastShown = useRef<number | null>(null);
  useEffect(() => {
    if (selectedIdx !== null) lastShown.current = selectedIdx;
  }, [selectedIdx]);
  const isOpen = selectedIdx !== null;
  useEffect(() => {
    if (!isOpen) {
      if (lastShown.current !== null) tiles.current[lastShown.current]?.focus();
      lastShown.current = null;
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab" || !dialog.current) return;
      const buttons = dialog.current.querySelectorAll<HTMLElement>("button:not(:disabled)");
      const [first, last] = [buttons[0], buttons[buttons.length - 1]];
      const inside = dialog.current.contains(document.activeElement);
      if (!inside || document.activeElement === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  return (
    <div className="container mx-auto px-4 py-8">
      <PageTitle {...PAGE_TITLES.letters} />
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
            ref={(el: HTMLButtonElement | null) => { tiles.current[i] = el; }}
            onClick={() => open(i)}
            className={`flex aspect-square flex-col items-center justify-center rounded-xl ${
              funColors[i % funColors.length]
            } font-display text-3xl font-bold text-card shadow-md transition-shadow hover:shadow-lg sm:text-4xl`}
          >
            {letter.upper}
            {showEmojiOnCard && (
              <span className="text-lg sm:text-xl"><Emoji char={letter.emoji} /></span>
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
              className="m-auto flex w-full max-w-sm flex-col items-center gap-6 rounded-3xl bg-card p-6 shadow-2xl sm:p-10 short:gap-2 short:p-4"
              onClick={(e) => e.stopPropagation()}
              ref={dialog}
            >
              <div className="flex items-center gap-4">
                <span className="font-display text-8xl font-bold text-primary short:text-6xl">
                  {selected.upper}
                </span>
                <span className="font-display text-8xl font-bold text-fun-pink short:text-6xl">
                  {selected.lower}
                </span>
              </div>
              {showEmojiInModal && <span className="text-7xl short:text-5xl"><Emoji char={selected.emoji} /></span>}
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
                השמעה <Emoji char="🔊" />
              </button>

              {/* Left to right like the alphabet: ◀ goes back towards A, ▶ on towards Z. */}
              <div className="flex gap-2">
                <button
                  onClick={() => show(Math.max(0, (selectedIdx ?? 0) - 1))}
                  className="min-h-11 rounded-xl bg-muted px-3 py-2 font-body font-bold text-foreground transition-colors hover:bg-border"
                  disabled={selectedIdx === 0}
                >
                  ◀ הקודם
                </button>
                <button
                  autoFocus
                  onClick={close}
                  className="min-h-11 rounded-xl bg-primary px-3 py-2 font-body font-bold text-primary-foreground"
                >
                  ✕ סגירה
                </button>
                <button
                  onClick={() => show(Math.min(displayLetters.length - 1, (selectedIdx ?? 0) + 1))}
                  className="min-h-11 rounded-xl bg-muted px-3 py-2 font-body font-bold text-foreground transition-colors hover:bg-border"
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
