/**
 * PROTOTYPE (#101), throwaway: three variants of the sticker reward loop, switched with ?variant=A|B|C
 * and the dev-only bar at the bottom. State lives in memory only; a reload starts over.
 * Hosted by the real Match round end (StickerMoment) and English Home (StickerEntry).
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";

const PER_STICKER = 25;
const PER_ALBUM = 40;
const PER_PAGE = 8;
const ALBUMS = [
  { name: "חיות", cover: "🐾", stickers: [..."🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🐦🐤🦆🦅🦉🦇🐺🐗🐴🦄🐝🐛🦋🐌🐞🐢🐍🦖🐙🦑🦀🐠🐬"] },
  { name: "אוכל", cover: "🍽️", stickers: [..."🍎🍐🍊🍋🍌🍉🍇🍓🫐🍈🍒🍑🥭🍍🥥🥝🍅🥑🥦🥕🌽🥐🍞🧀🥚🥞🧇🍔🍟🍕🌭🥪🌮🍿🍩🍪🎂🍰🧁🍭"] },
];
const VARIANTS = { A: "Big reveal", B: "At round end", C: "Always-on jar" } as const;
type Variant = keyof typeof VARIANTS;

const shuffled = (n: number) => [...Array(n).keys()].sort(() => Math.random() - 0.5);

// ---- in-memory store ----
let state = {
  variant: (new URLSearchParams(location.search).get("variant") as Variant) || "A",
  correct: 0,
  /** Earned, not yet shown (A and C show it at once, B at the round end). */
  pending: [] as number[],
  order: ALBUMS.map(() => shuffled(PER_ALBUM)),
};
if (!(state.variant in VARIANTS)) state.variant = "A";
const listeners = new Set<() => void>();
const set = (next: Partial<typeof state>) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
const useStore = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state);

const earnedCount = (correct: number) => Math.min(Math.floor(correct / PER_STICKER), PER_ALBUM * ALBUMS.length);
/** The n-th sticker earned (0-based): its album and emoji, in each album's random order. */
const stickerAt = (n: number) => {
  const album = Math.floor(n / PER_ALBUM);
  return { album, emoji: ALBUMS[album].stickers[state.order[album][n % PER_ALBUM]] };
};

export function earnPrototypeCorrect(by = 1) {
  const before = earnedCount(state.correct);
  const correct = state.correct + by;
  const after = earnedCount(correct);
  const fresh = Array.from({ length: after - before }, (_, i) => before + i);
  set({ correct, pending: [...state.pending, ...fresh] });
}

// ---- shared bits ----
const toNext = (correct: number) => PER_STICKER - (correct % PER_STICKER);

function ProgressBar({ correct, className = "" }: { correct: number; className?: string }) {
  return (
    <div className={`h-3 w-full overflow-hidden rounded-full bg-muted ${className}`}>
      <motion.div className="h-full rounded-full bg-secondary" animate={{ width: `${((correct % PER_STICKER) / PER_STICKER) * 100}%` }} />
    </div>
  );
}

function AlbumModal({ onClose, children }: { onClose(): void; children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" dir="rtl">
      <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-3xl bg-card p-6 shadow-2xl">
        <button onClick={onClose} aria-label="סגירה" className="float-left min-h-11 min-w-11 text-2xl">✕</button>
        {children}
      </motion.div>
    </motion.div>
  );
}

// ---- Variant A: full-screen reveal the moment a sticker is earned; album as a paged book ----
function RevealA() {
  const { pending } = useStore();
  const n = pending[0];
  if (n === undefined) return null;
  const s = stickerAt(n);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-primary/90" dir="rtl">
      <p className="font-display text-4xl font-bold text-primary-foreground">מדבקה חדשה! 🎉</p>
      <motion.div key={n} initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 120 }}
        className="flex h-48 w-48 items-center justify-center rounded-full bg-card text-9xl shadow-2xl ring-8 ring-secondary">{s.emoji}</motion.div>
      <p className="font-body text-xl text-primary-foreground">לאלבום ה{ALBUMS[s.album].name} {ALBUMS[s.album].cover}</p>
      <button onClick={() => set({ pending: pending.slice(1) })} className="rounded-xl bg-card px-8 py-4 font-display text-2xl font-bold text-primary shadow-lg">להדביק באלבום ✨</button>
    </motion.div>
  );
}

function BookA({ earned }: { earned: number }) {
  const album = Math.min(Math.floor(earned / PER_ALBUM), ALBUMS.length - 1);
  const [page, setPage] = useState(Math.floor(Math.min(earned - album * PER_ALBUM, PER_ALBUM - 1) / PER_PAGE));
  const inAlbum = (i: number) => album * PER_ALBUM + i < earned;
  // Slots are fixed places in the book; the n-th earned sticker fills the n-th slot.
  const slots = Array.from({ length: PER_PAGE }, (_, i) => page * PER_PAGE + i);
  return (
    <>
      <h2 className="mb-1 font-display text-3xl font-bold">{ALBUMS[album].cover} אלבום ה{ALBUMS[album].name}</h2>
      <p className="mb-4 text-muted-foreground">{Math.min(earned - album * PER_ALBUM, PER_ALBUM)} מתוך {PER_ALBUM} · עמוד {page + 1} מתוך {PER_ALBUM / PER_PAGE}</p>
      <div className="grid grid-cols-4 gap-3">
        {slots.map((i) => (
          <div key={i} className={`flex aspect-square items-center justify-center rounded-2xl text-5xl ${inAlbum(i) ? "bg-accent/40" : "border-4 border-dashed border-muted text-3xl text-muted-foreground"}`}>
            {inAlbum(i) ? stickerAt(album * PER_ALBUM + i).emoji : "?"}
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-between">
        <button disabled={page === 0} onClick={() => setPage(page - 1)} className="min-h-11 rounded-xl bg-muted px-4 disabled:opacity-30">→ הקודם</button>
        <button disabled={page === PER_ALBUM / PER_PAGE - 1} onClick={() => setPage(page + 1)} className="min-h-11 rounded-xl bg-muted px-4 disabled:opacity-30">הבא ←</button>
      </div>
    </>
  );
}

function EntryA() {
  const { correct } = useStore();
  const [open, setOpen] = useState(false);
  const earned = earnedCount(correct);
  return (
    <>
      <button onClick={() => setOpen(true)} dir="rtl" className="mx-auto mb-10 flex w-full max-w-md items-center gap-4 rounded-3xl bg-fun-orange p-5 text-start shadow-lg">
        <span className="text-6xl">📒</span>
        <span>
          <span className="block font-display text-2xl font-bold">האלבום שלי</span>
          <span className="block text-lg">{earned} מדבקות</span>
        </span>
      </button>
      <AnimatePresence>{open && <AlbumModal onClose={() => setOpen(false)}><BookA earned={earned} /></AlbumModal>}</AnimatePresence>
    </>
  );
}

// ---- Variant B: no interruption; the round-end card shows progress and reveals new stickers; album as one shelf with silhouettes ----
function RoundEndB() {
  const { correct, pending } = useStore();
  const [shown] = useState(pending);
  // Shown once, at this round end.
  useEffect(() => { if (pending.length) set({ pending: [] }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mb-4 rounded-2xl bg-card/90 p-4 text-foreground" dir="rtl">
      {shown.length > 0 ? (
        <div className="mb-3 flex flex-col items-center gap-1">
          <p className="font-display text-xl font-bold">הרווחת מדבקה!</p>
          <div className="flex gap-2">
            {shown.map((n, i) => (
              <motion.span key={n} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + i * 0.3, type: "spring" }} className="text-6xl">{stickerAt(n).emoji}</motion.span>
            ))}
          </div>
        </div>
      ) : null}
      <ProgressBar correct={correct} />
      <p className="mt-2 text-sm">עוד <b>{toNext(correct)}</b> תשובות נכונות למדבקה הבאה</p>
    </div>
  );
}

function ShelfB({ earned }: { earned: number }) {
  return (
    <>
      {ALBUMS.map((a, album) => {
        const got = Math.max(0, Math.min(earned - album * PER_ALBUM, PER_ALBUM));
        if (album > 0 && got === 0 && earned < album * PER_ALBUM) return <p key={a.name} className="mt-6 text-center text-muted-foreground">🔒 אלבום ה{a.name} נפתח אחרי {PER_ALBUM} מדבקות</p>;
        return (
          <section key={a.name} className="mb-6">
            <h2 className="mb-2 font-display text-2xl font-bold">{a.cover} {a.name} · {got}/{PER_ALBUM}</h2>
            <div className="grid grid-cols-8 gap-1">
              {Array.from({ length: PER_ALBUM }, (_, i) => {
                const has = i < got;
                // Silhouettes: every unearned sticker shows, greyed, so the Child sees what's left.
                const emoji = ALBUMS[album].stickers[state.order[album][i]];
                return <span key={i} className={`flex aspect-square items-center justify-center text-3xl ${has ? "" : "opacity-15 grayscale"}`}>{emoji}</span>;
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}

function EntryB() {
  const { correct } = useStore();
  const [open, setOpen] = useState(false);
  const earned = earnedCount(correct);
  const recent = Array.from({ length: Math.min(earned, 5) }, (_, i) => stickerAt(earned - 1 - i).emoji);
  return (
    <>
      <button onClick={() => setOpen(true)} dir="rtl" className="mx-auto mb-10 block w-full max-w-xl rounded-2xl bg-card p-4 text-start shadow">
        <span className="flex items-center justify-between">
          <span className="font-display text-xl font-bold">המדבקות שלי</span>
          <span className="text-3xl">{recent.length ? recent.join("") : "—"}</span>
        </span>
        <ProgressBar correct={correct} className="mt-3" />
        <span className="mt-1 block text-sm text-muted-foreground">עוד {toNext(correct)} תשובות נכונות למדבקה הבאה</span>
      </button>
      <AnimatePresence>{open && <AlbumModal onClose={() => setOpen(false)}><ShelfB earned={earned} /></AlbumModal>}</AnimatePresence>
    </>
  );
}

// ---- Variant C: a jar on every page fills up; a toast drops in at once; the album is a scene to stick on ----
function JarC() {
  const { correct, pending } = useStore();
  const [open, setOpen] = useState(false);
  const n = pending[0];
  useEffect(() => {
    if (n === undefined) return;
    const t = setTimeout(() => set({ pending: state.pending.slice(1) }), 2500);
    return () => clearTimeout(t);
  }, [n]);
  const fill = (correct % PER_STICKER) / PER_STICKER;
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="צנצנת המדבקות" className="fixed left-3 top-20 z-30 flex h-20 w-14 flex-col justify-end overflow-hidden rounded-b-2xl rounded-t-md border-4 border-primary bg-card shadow-lg">
        <motion.div className="w-full bg-secondary" animate={{ height: `${fill * 100}%` }} />
        <span className="absolute inset-x-0 top-1 text-center text-xs font-bold">{earnedCount(correct)}⭐</span>
      </button>
      <AnimatePresence>
        {n !== undefined && (
          <motion.div key={n} initial={{ y: -120 }} animate={{ y: 0 }} exit={{ y: -120 }} dir="rtl"
            className="fixed inset-x-0 top-3 z-50 mx-auto flex w-fit items-center gap-3 rounded-full bg-secondary px-6 py-3 font-display text-xl font-bold shadow-xl">
            <span className="text-5xl">{stickerAt(n).emoji}</span> מדבקה חדשה!
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{open && <AlbumModal onClose={() => setOpen(false)}><SceneC earned={earnedCount(correct)} /></AlbumModal>}</AnimatePresence>
    </>
  );
}

function SceneC({ earned }: { earned: number }) {
  const album = Math.min(Math.floor(earned / PER_ALBUM), ALBUMS.length - 1);
  const got = Math.min(earned - album * PER_ALBUM, PER_ALBUM);
  // Fixed spots on the scene, so a sticker always lands in the same place.
  const spot = (i: number) => ({ left: `${(i * 37) % 90 + 2}%`, top: `${(i * 53) % 85 + 4}%`, rotate: `${((i * 29) % 40) - 20}deg` });
  return (
    <>
      <h2 className="mb-3 font-display text-2xl font-bold">{ALBUMS[album].cover} {ALBUMS[album].name} · {got}/{PER_ALBUM}</h2>
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-gradient-to-b from-sky-200 to-green-200">
        {Array.from({ length: got }, (_, i) => (
          <span key={i} className="absolute text-4xl" style={{ left: spot(i).left, top: spot(i).top, rotate: spot(i).rotate }}>{stickerAt(album * PER_ALBUM + i).emoji}</span>
        ))}
      </div>
    </>
  );
}

// ---- what the host pages mount ----
/** Mounted in the Match round-complete card. */
export function StickerMoment() {
  const { variant } = useStore();
  return variant === "B" ? <RoundEndB /> : null;
}

/** Mounted on English Home. */
export function StickerEntry() {
  const { variant } = useStore();
  return variant === "A" ? <EntryA /> : variant === "B" ? <EntryB /> : null;
}

/** Mounted once in App, dev only: the variant switcher, the always-on overlays (A's reveal, C's jar), and the pace controls. */
export function StickersPrototypeBar() {
  const s = useStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const keys = Object.keys(VARIANTS) as Variant[];
  const go = (step: number) => {
    const variant = keys[(keys.indexOf(s.variant) + step + keys.length) % keys.length];
    set({ variant, pending: [] });
    navigate(`${pathname}?variant=${variant}`, { replace: true });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });
  return (
    <>
      {s.variant === "A" && <RevealA />}
      {s.variant === "C" && <JarC />}
      <div className="fixed bottom-3 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-black px-3 py-2 font-mono text-xs text-white shadow-2xl">
        <button onClick={() => go(-1)} className="px-2">◀</button>
        <span>{s.variant} ({VARIANTS[s.variant]})</span>
        <button onClick={() => go(1)} className="px-2">▶</button>
        <span className="opacity-60">| correct {s.correct} · stickers {earnedCount(s.correct)} · next in {toNext(s.correct)} · pending {s.pending.length}</span>
        <button onClick={() => earnPrototypeCorrect(5)} className="rounded bg-white/20 px-2">+5 ✓</button>
        <button onClick={() => earnPrototypeCorrect(PER_STICKER * 7)} className="rounded bg-white/20 px-2">+7 🏷️</button>
        <button onClick={() => set({ correct: 0, pending: [] })} className="rounded bg-white/20 px-2">reset</button>
      </div>
    </>
  );
}
