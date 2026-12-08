import { useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useFamily } from "@/family/FamilyStore";
import Sticker, { preloadSticker } from "./Sticker";
import { ALBUMS, TOTAL_STICKERS, stickerAt, stickersFor } from "./stickers";

/**
 * The full-screen reveal of the Playing Child's unseen Stickers, one after another. Mounted only where a round has ended,
 * and on the Subject picker, English Home and the Math hub, so it never interrupts a round.
 */
export default function StickerReveal() {
  const { stickers, stickerSeen } = useFamily();
  const reduce = useReducedMotion();
  const childId = stickers?.childId;
  const coming = stickers ? stickersFor(stickers.correct) : TOTAL_STICKERS;
  useEffect(() => {
    if (childId && coming < TOTAL_STICKERS) preloadSticker(stickerAt(childId, coming).id);
  }, [childId, coming]);

  const n = stickers?.unseen[0];
  if (n === undefined) return null;
  const sticker = stickerAt(stickers!.childId, n);
  const album = ALBUMS[sticker.album];
  // Drawn on the page's body: a round-end card that animates its scale would otherwise shrink the overlay with it.
  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label="מדבקה חדשה" initial={{ opacity: 0 }} animate={{ opacity: 1 }} dir="rtl"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-primary/90 p-4 text-center">
      <p className="font-display text-4xl font-bold text-primary-foreground">מדבקה חדשה! 🎉</p>
      <motion.div key={n} initial={reduce ? false : { scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 120 }}
        className="flex h-56 w-56 items-center justify-center rounded-full bg-card shadow-2xl ring-8 ring-secondary">
        <Sticker sticker={sticker} size={192} />
      </motion.div>
      <p className="font-body text-xl text-primary-foreground">לאלבום ה{album.name} {album.cover}</p>
      <button type="button" autoFocus onClick={stickerSeen} className="min-h-11 rounded-xl bg-card px-8 py-4 font-display text-2xl font-bold text-primary shadow-lg">
        להדביק באלבום ✨
      </button>
    </motion.div>,
    document.body,
  );
}
