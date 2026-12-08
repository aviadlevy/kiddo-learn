/**
 * Pandi's motion and sizes, as Tailwind classes (keyframes `guide-*` in tailwind.config.ts).
 * Every motion stops under prefers-reduced-motion; Pandi then stands still.
 */
export const MOTION = {
  /** Idle: a gentle bob, 4px up with a 3° lean, every 2.4s. */
  idle: "animate-guide-bob motion-reduce:animate-none",
  /** Cheering at a round's end: a 24px bounce, swaying ±6° and growing 8%, 0.7s each way. */
  cheer: "animate-guide-cheer motion-reduce:animate-none",
  /** After a mistake: a ±8° head tilt, 1.2s each way. */
  tilt: "animate-guide-tilt motion-reduce:animate-none",
  /** A bubble or caption opening: grows from 60% in 0.35s. */
  pop: "animate-guide-pop motion-reduce:animate-none",
  /** Growing to cheer a right answer, and shrinking back: 0.3s. */
  grow: "transition-[width,height] duration-300 motion-reduce:transition-none",
  /** Let go after a drag: he glides to his edge in 0.25s. */
  snap: "transition-[left,top,translate] duration-[250ms] motion-reduce:transition-none",
} as const;

/** How long a press on Pandi takes to pick him up for a drag; a shorter one is a tap that opens his bubble. */
export const HOLD_MS = 400;

/** How long Pandi reacts to an answer: grown and cheering, or tilting; taps pass through him meanwhile. */
export const REACT_MS = 2500;

export const SIZE = {
  /** On hubs and screens that explain a game: 80px on phones, 128px from `sm`. */
  corner: "h-20 w-20 sm:h-32 sm:w-32",
  /** During a round: a 48px tab. */
  tab: "h-12 w-12",
  /** Held long enough to drag: he grows 10% and casts a shadow, so the Child sees he's picked up. */
  held: "scale-110 drop-shadow-xl",
  /** The end-of-round moment: 224px on phones, 320px from `sm`. */
  roundEnd: "h-56 w-56 sm:h-80 sm:w-80",
  /** Beside the 224px Sticker disc in the end-of-round moment: both fit side by side at 360px. */
  besideSticker: "h-24 w-24 sm:h-40 sm:w-40",
  /** Cheering a right answer, grown from the tab in place: 112px on phones, 160px from `sm`. */
  react: "h-28 w-28 sm:h-40 sm:w-40",
  /** The bubble beside him: the rest of a phone's width (80px Pandi, his 12px inset, an 8px gap, a 20px margin), at most 24rem. */
  bubble: "max-w-[min(24rem,calc(100vw-7.5rem))] sm:text-lg",
} as const;

