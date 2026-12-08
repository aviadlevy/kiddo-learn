import { motion } from "framer-motion";
import { useDifficulty, DIFFICULTIES } from "@/context/DifficultyContext";
import CollapsibleSection from "./CollapsibleSection";
import Emoji from "@/components/Emoji";

export default function DifficultySelector() {
  const { difficulty, setDifficulty } = useDifficulty();

  return (
    <CollapsibleSection storageKey="ui-difficulty-open" label="רמת קושי">
      <div className="flex gap-2 rounded-2xl bg-card p-2 shadow-md" dir="rtl">
        {DIFFICULTIES.map((d) => {
          const isActive = difficulty === d.key;
          return (
            <button
              key={d.key}
              onClick={() => setDifficulty(d.key)}
              aria-pressed={isActive}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-xl px-2 py-2 font-body text-xs font-bold transition-colors sm:text-sm ${
                isActive ? "text-card" : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="difficulty-active"
                  className={`absolute inset-0 rounded-xl ${d.color} shadow-md`}
                  transition={{ type: "spring", bounce: 0.3, duration: 0.4 }}
                />
              )}
              <span className="relative z-10 text-lg"><Emoji char={d.emoji} /></span>
              <span className="relative z-10">{d.labelHe}</span>
            </button>
          );
        })}
      </div>
    </CollapsibleSection>
  );
}
