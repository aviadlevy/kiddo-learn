import type { VocabWord } from "@/data/learningData";

/** The Clue that prompts a Word in a Word Game: its emoji, or its Hebrew when it has no emoji. */
export default function Clue({ word, emojiClass, hebrewClass }: { word: VocabWord; emojiClass: string; hebrewClass: string }) {
  return (
    <span role="img" aria-label="Clue" dir="rtl" className={word.emoji ? emojiClass : hebrewClass}>
      {word.emoji || word.hebrew}
    </span>
  );
}
