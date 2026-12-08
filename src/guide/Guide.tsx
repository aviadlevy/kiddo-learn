import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useFamily } from "@/family/FamilyStore";
import { mathMuted } from "@/math/ExerciseSpeech";
import { LINES, greetingPrefix, screenLineId, type LineId } from "./lines";
import Pandi from "./Pandi";
import { preloadLine, preloadRoundEnd, sayLine } from "./sayLine";
import { MOTION, SIZE } from "./style";

export type GuideMode = "corner" | "tab";

const HUBS = /^\/(english|math|progress)?$/;
const ROUNDS = /^\/(match|spelling|memory|letters|reading|vocabulary|math\/[^/]+)$/;

/** How Pandi shows on a screen: in the corner on hubs, a tab during a round, absent elsewhere (a Mock Test shows him itself, at its end). */
export const guideMode = (pathname: string): GuideMode | null => (HUBS.test(pathname) ? "corner" : ROUNDS.test(pathname) ? "tab" : null);

const BUBBLE_MS = 5000;

/** Marks `key` as opened this session; true when it was the first time (always true when storage refuses). */
function markFirstVisit(key: string): boolean {
  try {
    if (sessionStorage.getItem(`guide-seen:${key}`)) return false;
    sessionStorage.setItem(`guide-seen:${key}`, "1");
  } catch {
    // Not remembered: the bubble opens on every visit instead.
  }
  return true;
}

/**
 * Pandi, the Guide, in the screen's start-side bottom corner. On a hub his bubble opens by itself on its first visit
 * in a session, then on a tap; during a round he is a tab whose bubble opens only on a tap. He speaks on 🔊 (his own recorded voice, so on every device),
 * and the page leaves room under him.
 */
export default function Guide({ mode: forced }: { mode?: GuideMode }) {
  const { pathname } = useLocation();
  const { playingChild } = useFamily();
  const mode = forced ?? guideMode(pathname);
  const screen = screenLineId(pathname);
  const [bubble, setBubble] = useState<LineId | null>(null);
  // The subject picker greets the Playing Child once a session, also when they are picked there after it opened.
  const greets = !!(mode && screen === "subjects" && playingChild);
  const muted = () => pathname.startsWith("/math") && mathMuted(playingChild?.id);

  useEffect(() => {
    // During a round the bubble opens only on a tap, so it never covers the game by itself.
    if (mode !== "corner") return setBubble(null);
    const first = markFirstVisit(pathname);
    setBubble(greets && markFirstVisit("greeting") ? "greeting" : first ? screen : null);
    // Deliberately once per screen: the Playing Child arriving is the effect below.
  }, [pathname, mode]);

  useEffect(() => {
    if (greets && markFirstVisit("greeting")) setBubble("greeting");
  }, [greets]);

  useEffect(() => {
    if (mode === "tab") preloadRoundEnd();
  }, [mode]);

  useEffect(() => {
    if (!bubble) return;
    preloadLine(bubble);
    const timer = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    return () => window.clearTimeout(timer);
  }, [bubble]);

  if (!mode) return null;
  const text = bubble === "greeting" && playingChild ? `${greetingPrefix(playingChild.nickname)} ${LINES.greeting.text}` : bubble && LINES[bubble].text;

  return (
    <>
      {/* Room under the page, so nothing sits under him. */}
      <div aria-hidden className={mode === "corner" ? SIZE.cornerPadding : SIZE.tabPadding} />
      <div dir="rtl" className="fixed bottom-3 start-3 z-30 flex items-end gap-2">
        <button type="button" aria-label="פנדי: מה עושים כאן?" aria-expanded={!!bubble} onClick={() => setBubble((b) => (b ? null : screen))} className="shrink-0">
          <Pandi className={`${mode === "corner" ? SIZE.corner : SIZE.tab} ${MOTION.idle}`} />
        </button>
        {bubble && (
          <div role="status" className={`relative mb-2 flex items-center gap-1 rounded-2xl bg-card py-1 ps-3 pe-1 font-bold text-foreground shadow-lg ring-1 ring-border ${SIZE.bubble} ${MOTION.pop} ${mode === "corner" ? "sm:mb-12" : ""}`}>
            <span className="py-2">{text}</span>
            {!muted() && (
              <button type="button" aria-label="השמעה" onClick={() => { if (!muted()) sayLine(bubble); }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl">🔊</button>
            )}
            <button type="button" aria-label="סגירה" onClick={() => setBubble(null)} className="absolute -top-2 -end-2 flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs shadow ring-1 ring-border">✕</button>
          </div>
        )}
      </div>
    </>
  );
}
