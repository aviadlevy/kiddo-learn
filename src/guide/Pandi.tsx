import panda from "@/stickers/art/panda.webp";
import { OUTLINE } from "@/stickers/Sticker";

/** Pandi (פנדי), the Guide: the Fluent 3D panda with the Stickers' die-cut outline. Size and motion come from `className`. */
export default function Pandi({ className = "" }: { className?: string }) {
  return <img src={panda} alt="" draggable={false} className={`object-contain ${className}`} style={{ filter: OUTLINE }} />;
}
