import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFamily } from "@/family/FamilyStore";
import Emoji from "@/components/Emoji";

/** How long the Parent choice must be held, so a young Child can't tap their way into editing Word Lists. */
export const PARENT_HOLD_MS = 2000;

/** The Parent choice: switches only after a press-and-hold, by pointer or by holding Enter/Space. */
function ParentChoice({ current, onChosen }: { current: boolean; onChosen: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const release = () => { clearTimeout(timer.current); setHolding(false); };
  const press = () => {
    clearTimeout(timer.current);
    setHolding(true);
    timer.current = setTimeout(() => { setHolding(false); onChosen(); }, PARENT_HOLD_MS);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const isHoldKey = (key: string) => key === "Enter" || key === " ";
  return (
    <button aria-pressed={current} aria-label="👤 הורה: לחצו והחזיקו 2 שניות כדי לעבור להורה"
      onPointerDown={press} onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
      onKeyDown={(e) => { if (isHoldKey(e.key)) { e.preventDefault(); if (!e.repeat) press(); } }}
      onKeyUp={(e) => isHoldKey(e.key) && release()}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative touch-none select-none overflow-hidden rounded-xl px-4 py-3 font-display text-xl font-bold shadow-sm ${current ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
      <span aria-hidden className="absolute inset-y-0 right-0 bg-primary/30 ease-linear"
        style={{ width: holding ? "100%" : "0%", transitionProperty: "width", transitionDuration: holding ? `${PARENT_HOLD_MS}ms` : "0ms" }} />
      <span className="relative"><Emoji char="👤" /> הורה</span>
      <span className="relative block text-sm font-normal">לחצו והחזיקו</span>
    </button>
  );
}

/**
 * The "who's playing?" picker: the Family's Children, no PIN, plus the Parent on a Parent Device. Picking one makes them the Playing Child.
 * Without `onClose` it can't be dismissed, for a Play Device that must know who's playing first.
 */
export function WhosPlayingPicker({ onClose }: { onClose?: () => void }) {
  const { family, children, playingChild, playAs } = useFamily();
  const choose = (childId: string | null) => { playAs(childId); onClose?.(); };
  // Portalled to <body>: the nav bar's backdrop-blur would otherwise be the containing block of this fixed overlay.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="מי משחק/ת?" dir="rtl" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-card p-6 text-center shadow-xl">
        <h2 className="font-display text-3xl font-bold text-foreground">מי משחק/ת?</h2>
        <p className="mb-4 mt-1 font-body text-muted-foreground">בחרו את השם שלכם</p>
        <div className="flex flex-col gap-2">
          {children.map((c) => (
            <button key={c.id} aria-pressed={playingChild?.id === c.id}
              onClick={() => choose(c.id)}
              className={`rounded-xl px-4 py-3 font-display text-xl font-bold shadow-sm ${playingChild?.id === c.id ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-muted/70"}`}>
              <Emoji char={c.emoji} /> {c.nickname}
            </button>
          ))}
          {family.role !== "guest" && family.parentDevice && <ParentChoice current={family.role === "parent"} onChosen={() => choose(null)} />}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * The Playing Child in the nav bar (or the Parent, on a Parent Device); tapping it opens the picker when there's someone to switch to.
 * A Play Device with no Playing Child asks who's playing until one is picked.
 */
export function PlayingChild() {
  const { family, children, playingChild } = useFamily();
  const [open, setOpen] = useState(false);
  if (family.role === "guest") return null;
  if (family.role === "child" && !playingChild) return <WhosPlayingPicker />;
  const canSwitch = family.parentDevice || children.length > 1;
  const shown = playingChild ?? { emoji: "👤", nickname: "הורה" };
  return (
    <>
      {/* dir="auto": a long name truncates at its own end, Hebrew or English. */}
      <button dir="auto" aria-label={`משחק/ת עכשיו: ${shown.nickname}`} onClick={() => canSwitch && setOpen(true)} disabled={!canSwitch}
        className="min-h-11 min-w-0 truncate whitespace-nowrap rounded-full bg-muted px-3 py-1.5 font-display text-base font-bold text-foreground enabled:hover:bg-muted/70">
        <Emoji char={shown.emoji} /> {shown.nickname}
      </button>
      {open && <WhosPlayingPicker onClose={() => setOpen(false)} />}
    </>
  );
}

/** "Not you?" under a greeting: opens the picker, when there's someone to switch to. */
export function NotYou() {
  const { family, children } = useFamily();
  const [open, setOpen] = useState(false);
  if (family.role === "guest" || !(family.parentDevice || children.length > 1)) return null;
  return (
    <>
      {/* dir="rtl" keeps the "?" at the end of the Hebrew. */}
      <button onClick={() => setOpen(true)} dir="rtl" className="min-h-11 px-2 font-body text-base text-primary underline">לא את/ה?</button>
      {open && <WhosPlayingPicker onClose={() => setOpen(false)} />}
    </>
  );
}
