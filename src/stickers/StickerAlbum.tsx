import { useState, type ReactNode } from "react";
import { useFamily } from "@/family/FamilyStore";
import Sticker from "./Sticker";
import { ALBUMS, PAGE_SIZE, TOTAL_STICKERS, albumStart, pointsFor, pointsToNext, stickerAt, stickersFor } from "./stickers";
import Emoji from "@/components/Emoji";
import { howMany } from "@/lib/howMany";

/** The 📒 card on the Subject picker, English Home and the Math hub: the Playing Child's progress to their next Sticker, opening their album; nothing where no Child is playing. */
export default function StickerAlbum() {
  const { stickers } = useFamily();
  const [open, setOpen] = useState(false);
  if (!stickers) return null;
  const count = stickersFor(stickers.points);
  const left = pointsToNext(stickers.points);
  const price = pointsFor(count + 1) - pointsFor(count);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} dir="rtl"
        className="mx-auto mb-10 flex w-full max-w-md items-center gap-4 rounded-3xl bg-fun-orange p-5 text-start shadow-lg transition-transform hover:scale-105">
        <span className="text-6xl" aria-hidden><Emoji char="📒" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-2xl font-bold">האלבום שלי</span>
          <span className="block font-body text-lg">{howMany(count, "מדבקה אחת", "מדבקות")}</span>
          {count < TOTAL_STICKERS && (
            <>
              {/* Inside a button screen readers drop the bar's role; the line below says the same. */}
              <span aria-hidden className="mt-2 block h-3 w-full overflow-hidden rounded-full bg-card/60">
                <span className="block h-full rounded-full bg-secondary" style={{ width: `${((price - left) / price) * 100}%` }} />
              </span>
              <span className="mt-1 block font-body text-sm">
                עוד {howMany(left, "נקודה אחת", "נקודות")} למדבקה הבאה
              </span>
            </>
          )}
        </span>
      </button>
      {open && <AlbumPages childId={stickers.childId} count={count} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The paged album: the newest open album first; a full album opens the next, and the earlier ones stay viewable. */
function AlbumPages({ childId, count, onClose }: { childId: string; count: number; onClose(): void }) {
  const opened = ALBUMS.filter((_, a) => a === 0 || count >= albumStart(a)).length;
  const [album, setAlbum] = useState(opened - 1);
  const size = ALBUMS[album].stickers.length;
  const have = Math.min(Math.max(count - albumStart(album), 0), size);
  const pages = Math.ceil(size / PAGE_SIZE);
  // Opens on the page with the newest sticker.
  const [page, setPage] = useState(Math.floor(Math.max(have - 1, 0) / PAGE_SIZE));
  const showAlbum = (a: number) => {
    setAlbum(a);
    setPage(0);
  };
  return (
    <div onClick={onClose} className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" dir="rtl">
      <div role="dialog" aria-modal="true" aria-label="האלבום שלי" onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-3xl bg-card p-6 shadow-2xl">
        <button type="button" onClick={onClose} aria-label="סגירה" className="float-left min-h-11 min-w-11 text-2xl">✕</button>
        {opened > 1 && (
          <div role="group" aria-label="אלבומים" className="mb-3 flex flex-wrap gap-2">
            {ALBUMS.slice(0, opened).map((a, i) => (
              <button key={a.id} type="button" aria-pressed={i === album} onClick={() => showAlbum(i)}
                className={`min-h-11 rounded-full px-3 font-body font-semibold ${i === album ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                <Emoji char={a.cover} /> {a.name}
              </button>
            ))}
          </div>
        )}
        <h2 className="mb-1 font-display text-3xl font-bold text-foreground"><Emoji char={ALBUMS[album].cover} /> אלבום ה{ALBUMS[album].name}</h2>
        <p className="mb-4 font-body text-muted-foreground">{have} מתוך {size} · עמוד {page + 1} מתוך {pages}</p>
        <AlbumSlots childId={childId} album={album} page={page} have={have} />
        <div className="mt-4 flex justify-between">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="min-h-11 rounded-xl bg-muted px-4 font-body disabled:opacity-30">→ הקודם</button>
          <button type="button" disabled={page === pages - 1} onClick={() => setPage(page + 1)} className="min-h-11 rounded-xl bg-muted px-4 font-body disabled:opacity-30">הבא ←</button>
        </div>
      </div>
    </div>
  );
}

/**
 * One page of an album: the Child's first `have` Stickers of it in their slots, "?" in the empty ones.
 * `pasted` stands in the slot of the Sticker being pasted, in place of the plain Sticker.
 */
export function AlbumSlots({ childId, album, page, have, size = 80, pasted }: { childId: string; album: number; page: number; have: number; size?: number; pasted?: { slot: number; sticker: ReactNode } }) {
  const length = Math.min(PAGE_SIZE, ALBUMS[album].stickers.length - page * PAGE_SIZE);
  const slots = Array.from({ length }, (_, i) => page * PAGE_SIZE + i);
  return (
    <div role="list" aria-label="עמוד באלבום" className="grid grid-cols-4 gap-3">
      {slots.map((slot) => (
        <div role="listitem" key={slot} className="flex aspect-square items-center justify-center">
          {slot === pasted?.slot
            ? pasted.sticker
            : slot < have
              ? <Sticker sticker={stickerAt(childId, albumStart(album) + slot)} size={size} />
              : <span className="flex h-full w-full items-center justify-center rounded-2xl border-4 border-dashed border-muted font-display text-3xl text-muted-foreground">?</span>}
        </div>
      ))}
    </div>
  );
}
