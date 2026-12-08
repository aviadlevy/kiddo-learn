import type { VocabWord } from "@/data/learningData";
import Emoji from "@/components/Emoji";

/** The Clue that prompts a Word in a Word Game: its emoji, or its Hebrew when it has no emoji. */
export default function Clue({ word, emojiClass, hebrewClass }: { word: VocabWord; emojiClass: string; hebrewClass: string }) {
  return (
    <span role="img" aria-label="רמז" dir="rtl" className={word.emoji ? emojiClass : hebrewClass}>
      {word.emoji ? <Emoji char={word.emoji} /> : word.hebrew}
    </span>
  );
}
