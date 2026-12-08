import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import Sticker, { preloadSticker } from "./Sticker";
import { ALBUMS, TOTAL_STICKERS, stickerAt, stickersFor } from "./stickers";
import Emoji, { emojify } from "@/components/Emoji";

/** Loads the Playing Child's next Sticker's picture ahead, so it shows even if the device is offline when it is earned. */
export function usePreloadNextSticker() {
  const { stickers } = useFamily();
  const childId = stickers?.childId;
  const coming = stickers ? stickersFor(stickers.correct) : TOTAL_STICKERS;
  useEffect(() => {
    if (childId && coming < TOTAL_STICKERS) preloadSticker(stickerAt(childId, coming).id);
  }, [childId, coming]);
}

/**
 * The Playing Child's first unseen Sticker: its disc, its album and the button that pastes it; nothing when none is unseen.
 * `title` heads it, and `beside` stands next to the disc: Pandi's line and Pandi, in the end-of-round moment.
 */
export function StickerCard({ title = "מדבקה חדשה! 🎉", beside }: { title?: string; beside?: ReactNode }) {
  const { stickers, stickerSeen } = useFamily();
  const reduce = useReducedMotion();
  const n = stickers?.unseen[0];
  if (n === undefined) return null;
  const sticker = stickerAt(stickers!.childId, n);
  const album = ALBUMS[sticker.album];
  return (
    <>
      <p className="font-display text-4xl font-bold text-primary-foreground">{emojify(title)}</p>
      <div className="flex items-center gap-2">
        {beside}
        <motion.div key={n} initial={reduce ? false : { scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 120 }}
          className="flex h-56 w-56 shrink-0 items-center justify-center rounded-full bg-card shadow-2xl ring-8 ring-secondary">
          <Sticker sticker={sticker} size={192} />
        </motion.div>
      </div>
      <p className="font-body text-xl text-primary-foreground">לאלבום ה{album.name} <Emoji char={album.cover} /></p>
      <button type="button" autoFocus onClick={stickerSeen} className="min-h-11 rounded-xl bg-card px-8 py-4 font-display text-2xl font-bold text-primary shadow-lg">
        להדביק באלבום <Emoji char="✨" />
      </button>
    </>
  );
}

/**
 * A full-screen dialog, drawn on the page's body: a round-end card that animates its scale would otherwise shrink it with it.
 * Shared by the end-of-round moment and the Sticker reveal, so they look the same.
 */
export function FullScreen({ label, children }: { label: string; children: ReactNode }) {
  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label={label} initial={{ opacity: 0 }} animate={{ opacity: 1 }} dir="rtl"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 overflow-hidden bg-primary/90 p-4 text-center">
      {children}
    </motion.div>,
    document.body,
  );
}

/**
 * The full-screen reveal of the Playing Child's unseen Stickers, one after another, on the Subject picker, English Home and
 * the Math hub. A Sticker earned in a round shows inside that round's end-of-round moment, so this shows only those left unseen.
 */
export default function StickerReveal() {
  const { stickers } = useFamily();
  usePreloadNextSticker();
  if (!stickers?.unseen.length) return null;
  return <FullScreen label="מדבקה חדשה"><StickerCard /></FullScreen>;
}
