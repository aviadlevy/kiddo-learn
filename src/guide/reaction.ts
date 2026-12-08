import { sayLine } from "./sayLine";

/**
 * How Pandi reacts to an answer, in place: a right one makes him grow and cheer with his bubble, a wrong one makes his
 * tab tilt with a small bubble; then he's back. `lifted` raises the cheer above a result panel's button.
 */
export type Reaction = { kind: "cheer" | "wrong"; lifted?: boolean };

const listeners = new Set<(reaction: Reaction) => void>();

/** The Guide listens here; it returns the unsubscribe. */
export function onReaction(listener: (reaction: Reaction) => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** A right answer. `say` speaks "כל הכבוד!" in his voice: call it inside the answer's tap, where an iPhone allows audio. */
export function cheer({ say = false, lifted = false } = {}) {
  if (say) sayLine("cheer");
  listeners.forEach((listener) => listener({ kind: "cheer", lifted }));
}

/** A wrong answer: silent, so the game's own speech (the Word) is never cut. */
export function tilt() {
  listeners.forEach((listener) => listener({ kind: "wrong" }));
}
