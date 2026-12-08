import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CHEER_BUBBLE, LINES } from "./lines";
import Pandi from "./Pandi";
import { MOTION, SIZE } from "./style";

export const PEEK_MS = 2500;

/**
 * Pandi peeks up from the bottom-left edge for 2.5s: after a wrong answer with "כמעט! נסו שוב" and a tilt, or cheering a
 * right one with "כל הכבוד!". Silent, so it never cuts off the game's own speech; it passes taps through, and on the left it
 * stays clear of a shown answer and of Pandi's tab. `lifted` raises it above a result panel's button (Spelling's מילה הבאה).
 * Each new `count` (from 1) peeks again; a count back at 0 hides it.
 */
export default function Peek({ count, cheer = false, lifted = false }: { count: number; cheer?: boolean; lifted?: boolean }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!count) return setShown(0);
    setShown(count);
    const timer = window.setTimeout(() => setShown(0), PEEK_MS);
    return () => window.clearTimeout(timer);
  }, [count]);
  if (!shown) return null;
  return createPortal(
    <div key={shown} role="status" dir="rtl"
      className={`${MOTION.peek} pointer-events-none fixed left-2 z-40 flex flex-col items-center ${lifted ? "bottom-28" : "bottom-0"}`}>
      <p className="rounded-2xl bg-card px-4 py-2 font-display text-lg font-bold text-foreground shadow-lg ring-1 ring-border">{cheer ? CHEER_BUBBLE : LINES.wrong.text}</p>
      <Pandi className={`${cheer ? MOTION.cheer : MOTION.tilt} ${SIZE.peek}`} />
    </div>,
    document.body,
  );
}
