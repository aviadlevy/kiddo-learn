import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LINES } from "./lines";
import Pandi from "./Pandi";
import { MOTION, SIZE } from "./style";

export const PEEK_MS = 2500;

/**
 * After a wrong answer, Pandi peeks up from the bottom-left edge for 2.5s with "כמעט! נסו שוב". Silent, so it never cuts off
 * the game's own speech; it passes taps through, and on the left it stays clear of a shown answer and of Pandi's tab.
 * Each new `mistakes` count (from 1) peeks again.
 */
export default function WrongPeek({ mistakes }: { mistakes: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!mistakes) return;
    setShown(mistakes);
    const timer = window.setTimeout(() => setShown(0), PEEK_MS);
    return () => window.clearTimeout(timer);
  }, [mistakes]);
  if (!shown) return null;
  return createPortal(
    <div key={shown} role="status" dir="rtl" className={`${MOTION.peek} pointer-events-none fixed bottom-0 left-2 z-40 flex flex-col items-center`}>
      <p className="rounded-2xl bg-card px-4 py-2 font-display text-lg font-bold text-foreground shadow-lg ring-1 ring-border">{LINES.wrong.text}</p>
      <Pandi className={`${MOTION.tilt} ${SIZE.peek}`} />
    </div>,
    document.body,
  );
}
