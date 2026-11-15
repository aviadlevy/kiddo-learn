import { useState } from "react";
import { useFamily } from "@/family/FamilyStore";

/**
 * The "who's playing?" picker: the Family's Children, no PIN. Picking one makes them the Playing Child.
 * Without `onClose` it can't be dismissed, for a Child Device that must know who's playing first.
 */
export function WhosPlayingPicker({ onClose }: { onClose?: () => void }) {
  const { children, playingChild, playAs } = useFamily();
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="מי משחק/ת?" dir="rtl" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-card p-6 text-center shadow-xl">
        <h2 className="font-display text-3xl font-bold text-foreground">מי משחק/ת?</h2>
        <p className="mb-4 mt-1 font-body text-muted-foreground">בחרו את השם שלכם</p>
        <div className="flex flex-col gap-2">
          {children.map((c) => (
            <button key={c.id} aria-pressed={playingChild?.id === c.id}
              onClick={() => { playAs(c.id); onClose?.(); }}
              className={`rounded-xl px-4 py-3 font-display text-xl font-bold shadow-sm ${playingChild?.id === c.id ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-muted/70"}`}>
              {c.emoji} {c.nickname}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The Playing Child in the nav bar; tapping it opens the picker when there's someone to switch to.
 * A Child Device with no Playing Child asks who's playing until one is picked.
 */
export function PlayingChild() {
  const { family, children, playingChild } = useFamily();
  const [open, setOpen] = useState(false);
  if (family.role === "child" && !playingChild) return <WhosPlayingPicker />;
  if (!playingChild) return null;
  const canSwitch = children.length > 1;
  return (
    <>
      <button aria-label={`משחק/ת עכשיו: ${playingChild.nickname}`} onClick={() => canSwitch && setOpen(true)} disabled={!canSwitch}
        className="rounded-full bg-muted px-3 py-1.5 font-display text-base font-bold text-foreground enabled:hover:bg-muted/70">
        {playingChild.emoji} {playingChild.nickname}
      </button>
      {open && <WhosPlayingPicker onClose={() => setOpen(false)} />}
    </>
  );
}
