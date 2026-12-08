import type { CSSProperties } from "react";
import { seedOf } from "@/lib/seededRandom";
import type { PlacedSticker } from "./stickers";

// Shipped with the app under assets/, so once loaded a picture stays cached and shows offline.
const ART = import.meta.glob<string>("./art/*.webp", { eager: true, query: "?url", import: "default" });
const artOf = (id: string) => ART[`./art/${id}.webp`];

/** Loads a sticker's picture ahead, so it shows even if the device is offline when the sticker is earned. */
export const preloadSticker = (id: string) => { new Image().src = artOf(id); };

/** The die-cut look: a white outline and a soft shadow around the picture. */
export const OUTLINE = "drop-shadow(3px 0 0 white) drop-shadow(-3px 0 0 white) drop-shadow(0 3px 0 white) drop-shadow(0 -3px 0 white) drop-shadow(0 4px 5px rgb(0 0 0 / 0.3))";

/** A die-cut sticker: the picture with a white outline and a soft shadow, at a slight tilt of its own; a shiny one glints. */
export default function Sticker({ sticker, size = 88 }: { sticker: PlacedSticker; size?: number }) {
  const img = artOf(sticker.id);
  const art = { width: size * 0.78, height: size * 0.78 };
  // Masked to the picture, so only the art glints, not the outline.
  const glint: CSSProperties = {
    ...art, position: "absolute", maskImage: `url("${img}")`, WebkitMaskImage: `url("${img}")`, maskSize: "contain", WebkitMaskSize: "contain",
    backgroundImage: "linear-gradient(115deg, transparent 38%, #ff9ad5 44%, #9ae7ff 48%, #b6ff9a 52%, #fff59a 56%, transparent 62%)",
    backgroundSize: "300% 300%", backgroundPosition: "50% 50%", mixBlendMode: "overlay", opacity: 0.9,
  };
  return (
    <span className="flex items-center justify-center" style={{ width: size, height: size, rotate: `${(seedOf(sticker.id) % 13) - 6}deg` }}>
      <span className="relative flex items-center justify-center" style={art}>
        <img src={img} alt={sticker.word} loading="lazy" style={{ ...art, filter: OUTLINE }} />
        {sticker.shiny && <span className="animate-shine motion-reduce:animate-none" style={glint} />}
      </span>
    </span>
  );
}
