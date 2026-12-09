import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useLocation } from "react-router-dom";
import { useFamily } from "@/family/FamilyStore";
import { LINES, greetingPrefix, screenLineId, type LineId } from "./lines";
import Pandi from "./Pandi";
import { onReaction, type Reaction } from "./reaction";
import { preloadLine, preloadRoundEnd, sayLine } from "./sayLine";
import { HOLD_MS, MOTION, REACT_MS, SIZE } from "./style";
import { loadPlace, nearestPlace, placeStyle, savePlace } from "./place";
import Emoji from "@/components/Emoji";

export type GuideMode = "corner" | "tab";

const HUBS = /^\/(english|math|progress)?$/;
/** A hub: the Subject picker, English Home, the Math hub or Progress. */
export const isHub = (pathname: string) => HUBS.test(pathname);
const ROUNDS = /^\/(match|spelling|memory|letters|reading|vocabulary|math\/[^/]+)$/;

/** How Pandi shows on a screen: in the corner on hubs, a tab during a round, absent elsewhere (a Mock Test shows him itself, at its end). */
export const guideMode = (pathname: string): GuideMode | null => (isHub(pathname) ? "corner" : ROUNDS.test(pathname) ? "tab" : null);

const BUBBLE_MS = 5000;
/** A finger that moves this far (px) before the hold is a scroll, not a pick-up. */
const SLOP = 8;

/** The nav bar's bottom: he stands under it, never behind it. */
function useNavBottom() {
  const measure = () => document.querySelector("nav")?.getBoundingClientRect().bottom ?? 0;
  const [bottom, setBottom] = useState(measure);
  // Before paint: the nav isn't in the DOM at the first render, and his snap motion would show the correction.
  useLayoutEffect(() => {
    const update = () => setBottom(measure());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return bottom;
}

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
 * Pandi, the Guide, floating on the side edge the Child put him (see place.ts): a long press picks him up, and let go he glides to the nearer side.
 * A game's answer makes him react in place (see reaction.ts). On a hub his bubble opens by itself on its first visit
 * in a session, then on a tap; during a round he is a tab whose bubble opens only on a tap. He speaks on 🔊 (his own recorded voice, so on every device).
 */
export default function Guide({ mode: forced }: { mode?: GuideMode }) {
  const { pathname } = useLocation();
  const { playingChild } = useFamily();
  const mode = forced ?? guideMode(pathname);
  const screen = screenLineId(pathname);
  const [bubble, setBubble] = useState<LineId | null>(null);
  // Reacting to an answer: grown in place with his bubble, then back. `n` restarts it on each answer.
  const [reaction, setReaction] = useState<(Reaction & { n: number }) | null>(null);
  // The subject picker greets the Playing Child once a session, also when they are picked there after it opened.
  const greets = !!(mode && screen === "subjects" && playingChild);
  const [place, setPlace] = useState(loadPlace);
  const navBottom = useNavBottom();
  // Held and dragged: where his top-left is, under the finger.
  const [drag, setDrag] = useState<{ left: number; top: number } | null>(null);
  const press = useRef<{ x: number; y: number; dx: number; dy: number; timer: number; held: boolean } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const wasDragged = useRef(false);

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

  // A press left without its pointerup (a reaction began, or the screen changed under the finger) lets him go where he was.
  const dropPress = () => {
    window.clearTimeout(press.current?.timer);
    press.current = null;
    setDrag(null);
  };

  useEffect(() => onReaction((next) => {
    dropPress();
    setBubble(null);
    setReaction((r) => ({ ...next, n: (r?.n ?? 0) + 1 }));
  }), []);

  useEffect(() => {
    if (!reaction) return;
    const timer = window.setTimeout(() => setReaction(null), REACT_MS);
    return () => window.clearTimeout(timer);
  }, [reaction]);

  useEffect(() => {
    if (!bubble) return;
    preloadLine(bubble);
    const timer = window.setTimeout(() => setBubble(null), BUBBLE_MS);
    return () => window.clearTimeout(timer);
  }, [bubble]);

  useEffect(() => {
    // Held, his finger moves him rather than scrolling the page; React's touch listeners can't stop the scroll (they're passive).
    const stopScroll = (e: TouchEvent) => press.current?.held && e.preventDefault();
    const el = button.current;
    el?.addEventListener("touchmove", stopScroll, { passive: false });
    // Another Guide (the Mock Test's end) may have moved him meanwhile.
    if (mode) setPlace(loadPlace());
    return () => {
      el?.removeEventListener("touchmove", stopScroll);
      dropPress();
    };
  }, [mode]);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    wasDragged.current = false;
    if (e.button !== 0 || !e.isPrimary) return; // a second finger never takes him over
    const rect = e.currentTarget.getBoundingClientRect();
    const timer = window.setTimeout(() => {
      press.current!.held = true;
      setBubble(null);
      setDrag({ left: rect.left, top: rect.top });
    }, HOLD_MS);
    press.current = { x: e.clientX, y: e.clientY, dx: e.clientX - rect.left, dy: e.clientY - rect.top, timer, held: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    if (p.held) setDrag({ left: e.clientX - p.dx, top: e.clientY - p.dy });
    else if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) letGo(e);
  };

  const letGo = (e: PointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    if (!p || !e.isPrimary) return;
    press.current = null;
    window.clearTimeout(p.timer);
    if (!p.held) return;
    wasDragged.current = true; // the click that may follow this pointerup is not a tap
    const next = nearestPlace(e.currentTarget.getBoundingClientRect(), window.innerWidth, window.innerHeight, navBottom);
    setPlace(next);
    savePlace(next);
    setDrag(null);
  };

  if (!mode) return null;
  const cheering = reaction?.kind === "cheer";
  const size = cheering ? SIZE.react : mode === "corner" ? SIZE.corner : SIZE.tab;
  const motion = cheering ? MOTION.cheer : reaction ? MOTION.tilt : MOTION.idle;
  const text = bubble === "greeting" && playingChild ? `${greetingPrefix(playingChild.nickname)} ${LINES.greeting.text}` : bubble && LINES[bubble].text;

  const { x, y } = place;
  const where: CSSProperties = drag ? { left: drag.left, top: drag.top } : placeStyle(place, navBottom, !!reaction?.lifted);
  // His bubbles open beside him toward the screen, sliding along his height as he does, so they stay on screen.
  const bubbleStyle: CSSProperties = { top: `${y * 100}%`, translate: `0 ${-y * 100}%` };
  const bubbleClass = `absolute w-max rounded-2xl bg-card font-bold text-foreground shadow-lg ring-1 ring-border ${x === 0 ? "left-[calc(100%+0.5rem)]" : "right-[calc(100%+0.5rem)]"} ${SIZE.bubble}`;

  return (
    <div dir="rtl" style={where} className={`fixed z-30 w-max ${drag ? "" : MOTION.snap} ${reaction ? "pointer-events-none" : ""}`}>
      <button ref={button} type="button" aria-label="פנדי: מה עושים כאן?" aria-expanded={!!bubble}
        onClick={() => (wasDragged.current ? (wasDragged.current = false) : setBubble((b) => (b ? null : screen)))}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={letGo} onPointerCancel={letGo}
        onContextMenu={(e) => e.preventDefault()} className="block select-none [-webkit-touch-callout:none]">
        <Pandi className={`${MOTION.grow} ${size} ${drag ? SIZE.held : motion}`} />
      </button>
      {reaction && (
        <p key={reaction.n} role="status" style={bubbleStyle} className={`pointer-events-none ${bubbleClass} font-display ${MOTION.pop} ${cheering ? "px-4 py-2 text-lg" : "px-3 py-1 text-sm"}`}>
          {LINES[reaction.kind].text}
        </p>
      )}
      {bubble && (
        <div role="status" style={bubbleStyle} className={`${bubbleClass} flex items-center gap-1 py-1 ps-3 pe-1 ${MOTION.pop}`}>
          <span className="py-2">{text}</span>
          <button type="button" aria-label="השמעה" onClick={() => sayLine(bubble)} className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl"><Emoji char="🔊" /></button>
          {/* A 44px tap target around the small ✕, offset so the ✕ stays where it was (-8px + (44-24)/2). */}
          <button type="button" aria-label="סגירה" onClick={() => setBubble(null)} className="absolute -top-[18px] -end-[18px] flex h-11 w-11 items-center justify-center">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs shadow ring-1 ring-border">✕</span>
          </button>
        </div>
      )}
    </div>
  );
}

