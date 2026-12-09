import { useState, useMemo } from "react";
import CollapsibleSection from "@/components/CollapsibleSection";
import { motion, AnimatePresence } from "framer-motion";
import { useLevelWords } from "@/family/levels";
import { useFamily } from "@/family/FamilyStore";
import { getCategoryLabel } from "@/data/learningData";
import { useDifficulty } from "@/context/DifficultyContext";
import { speak } from "@/lib/speech";
import { useMute } from "@/context/MuteContext";
import { Volume2 } from "lucide-react";
import ActiveListBanner from "@/components/ActiveListBanner";
import Clue from "@/components/Clue";
import DifficultySelector from "@/components/DifficultySelector";
import PageTitle from "@/components/PageTitle";
import { PAGE_TITLES } from "@/data/pageTitles";

export default function Vocabulary() {
  const [muted] = useMute();
  const activeWords = useLevelWords();
  const { difficulty } = useDifficulty();
  const { recordRound } = useFamily();
  const categories = ["All", ...new Set(activeWords.map((w) => w.category))];
  const [category, setCategory] = useState("All");
  const [flipped, setFlipped] = useState<Set<string>>(new Set());

  const words = useMemo(
    () => (category === "All" ? activeWords : activeWords.filter((w) => w.category === category)),
    [category, activeWords],
  );

  // Difficulty affects card display:
  // easy: emoji visible, hebrew shown on flip
  // medium: emoji visible, no hebrew hint (must remember)
  // hard: just the english word on the card; emoji and hebrew on flip
  // expert: same cards as hard; it differs only in its Words (on All Words it adds the expert ones)
  const showEmojiDefault = difficulty === "easy" || difficulty === "medium";
  const showHebrewOnFlip = difficulty !== "medium";

  const toggleFlip = (word: string) => {
    if (!flipped.has(word)) recordRound("vocabulary");
    setFlipped((prev) => {
      if (prev.has(word)) {
        // Clicking the same card closes it
        return new Set();
      }
      // Clicking a new card closes all others and opens this one
      return new Set([word]);
    });
    if (!muted) speak(word);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <PageTitle {...PAGE_TITLES.vocabulary} />
      <p className="mb-4 text-center font-body text-lg text-muted-foreground" dir="rtl">
        לחצו על כרטיסייה כדי לשמוע ולראות את התרגום!
      </p>

      <ActiveListBanner />

      <DifficultySelector />

      <CollapsibleSection storageKey="ui-category-open" label="קטגוריה">
        <div className="flex flex-wrap justify-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`min-h-11 rounded-full px-4 py-2 font-body font-semibold transition-colors ${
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

      <div className="mx-auto grid max-w-4xl grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        <AnimatePresence mode="popLayout">
          {words.map((word) => {
            const isFlipped = flipped.has(word.english);
            return (
              <motion.div
                key={word.english}
                layout
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
              >
                {/* The card holds two buttons side by side, not one inside the other: a button can't contain a button. */}
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={`flex flex-col items-center rounded-2xl shadow-md transition-colors ${
                    isFlipped ? "bg-accent text-accent-foreground" : "bg-card"
                  }`}
                >
                  <button onClick={() => toggleFlip(word.english)} className="flex w-full flex-col items-center gap-2 p-6">
                    {/* Emoji: always show if easy/medium, show on flip for hard/expert */}
                    {(showEmojiDefault || isFlipped) && (
                      <Clue word={word} emojiClass="text-5xl" hebrewClass="font-body text-2xl font-bold" />
                    )}

                    <span lang="en" className="max-w-full font-display text-xl font-bold long-word">
                      {word.english}
                    </span>

                    <AnimatePresence>
                      {isFlipped && showHebrewOnFlip && (
                        <motion.span
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="font-body text-lg font-semibold text-accent-foreground"
                          dir="rtl"
                        >
                          {word.hebrew}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </button>

                  <AnimatePresence>
                    {isFlipped && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        // Over the flip button's bottom padding, so the card keeps its spacing.
                        className="-mt-3 pb-6"
                      >
                        <button
                          onClick={() => speak(word.english, 0.7)}
                          className="flex min-h-11 items-center gap-1 rounded-full bg-fun-blue px-4 py-1 text-sm font-bold text-card shadow transition-transform hover:scale-110"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> השמעה
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
