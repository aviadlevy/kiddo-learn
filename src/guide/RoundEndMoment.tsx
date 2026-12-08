import { useEffect, useState } from "react";
import { useFamily } from "@/family/FamilyStore";
import { useMute } from "@/context/MuteContext";
import { FullScreen, StickerCard, usePreloadNextSticker } from "@/stickers/StickerReveal";
import { LINES } from "./lines";
import Pandi from "./Pandi";
import { cheer } from "./reaction";
import { sayLine, stopLine } from "./sayLine";
import { MOTION, SIZE } from "./style";

/**
 * The one full-screen moment where a round ends: Pandi cheers and says his line (unless 🔇 is on). The round's unseen Stickers are revealed
 * inside it, Pandi beside each, so a round never ends in two full-screen moments. Mount it where the round ends; it closes itself.
 * With `withoutSticker="cheer"`, a round that earned no Sticker gets only Pandi's silent cheer in place (see reaction.ts).
 * `onClose` runs once the full-screen moment is gone.
 */
export default function RoundEndMoment({ withoutSticker = "moment", onClose }: { withoutSticker?: "moment" | "cheer"; onClose?: () => void }) {
  const { stickers } = useFamily();
  const [muted] = useMute();
  const unseen = !!stickers?.unseen.length;
  // Fixed when the moment opens: pasting the last Sticker closes it rather than turning it into the plain moment.
  const [earned] = useState(unseen);
  const [open, setOpen] = useState(true);
  usePreloadNextSticker();
  const cheerOnly = !earned && withoutSticker === "cheer";
  useEffect(() => {
    if (cheerOnly) return cheer({ lifted: true }); // silent: the Word is being said; above the result panel's button
    if (!muted) sayLine(earned ? "round-end-sticker" : "round-end", { waitForSpeech: true });
    return stopLine; // leaving the round silences him, as it silences the round's speech
  }, []); // said once, when the moment opens
  const closed = cheerOnly || !open || (earned && !unseen);
  useEffect(() => {
    if (closed) onClose?.();
  }, [closed]);
  if (closed) return null;

  if (earned) {
    return (
      <FullScreen label="מדבקה חדשה">
        <StickerCard title={LINES["round-end-sticker"].text} beside={<Pandi className={`${MOTION.cheer} ${SIZE.besideSticker} shrink-0`} />} />
      </FullScreen>
    );
  }
  return (
    <FullScreen label="סוף סבב">
      <Pandi className={`${MOTION.cheer} ${SIZE.roundEnd}`} />
      <p className={`${MOTION.pop} font-display text-4xl font-bold text-primary-foreground sm:text-5xl`}>{LINES["round-end"].text}</p>
      <button type="button" autoFocus onClick={() => setOpen(false)} className="min-h-11 rounded-xl bg-card px-8 py-4 font-display text-2xl font-bold text-primary shadow-lg">
        המשך ◀
      </button>
    </FullScreen>
  );
}
