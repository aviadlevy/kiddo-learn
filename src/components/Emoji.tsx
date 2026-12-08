import { useState, type ReactNode } from "react";
import { emojiArt, splitEmoji } from "@/stickers/art";

/**
 * An emoji drawn as its Fluent 3D picture at the text's size, read by screen readers as the emoji itself.
 * Without a picture (a Child's own emoji), or when it can't load (offline before it was ever shown), the plain emoji.
 */
export default function Emoji({ char, className = "" }: { char: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const src = emojiArt(char);
  if (!src || failed) return <>{char}</>;
  return (
    <img src={src} alt={char} loading="lazy" draggable={false} onError={() => setFailed(true)}
      className={`inline-block h-[1.15em] w-[1.15em] max-w-none align-[-0.25em] ${className}`} />
  );
}

/** `text` with each of its emoji drawn by <Emoji>, for labels and data that mix emoji with words. */
export const emojify = (text: string): ReactNode[] =>
  splitEmoji(text).map((part, i) => (i % 2 ? <Emoji key={i} char={part} /> : part));
