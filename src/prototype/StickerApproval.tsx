/**
 * PROTOTYPE (#101), throwaway: every candidate sticker (Fluent Emoji 3D, MIT), album by album, to approve or reject,
 * in a choice of sticker frames. Choices save to src/prototype/sticker-approval.json through the dev server.
 * Route: /prototype/stickers
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import albums from "./stickerCandidates.json";

const PER_ALBUM = 40;
const CDN = "https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/";
const ENDPOINT = "/__prototype/sticker-approval";

type Decision = "yes" | "no";
type Frame = "diecut" | "badge" | "puffy";
const FRAMES: Record<Frame, string> = { diecut: "חיתוך לפי הצורה", badge: "עיגול", puffy: "ריבוע תפוח" };

const url = (src: string) => CDN + src.split("/").map(encodeURIComponent).join("/");
// A stable tilt per sticker, as it would sit in the book.
const tilt = (id: string) => ([...id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) % 13) - 6;

const OUTLINE = "drop-shadow(3px 0 0 white) drop-shadow(-3px 0 0 white) drop-shadow(0 3px 0 white) drop-shadow(0 -3px 0 white) drop-shadow(0 4px 5px rgb(0 0 0 / 0.3))";

export function Sticker({ src, frame, shiny, size = 88, id }: { src: string; frame: Frame; shiny: boolean; size?: number; id: string }) {
  const img = url(src);
  const art = { width: size * 0.78, height: size * 0.78 };
  // The shimmer is masked to the art itself, so only the picture glints, not the frame.
  const shimmer: CSSProperties = {
    ...art, position: "absolute", maskImage: `url("${img}")`, WebkitMaskImage: `url("${img}")`, maskSize: "contain", WebkitMaskSize: "contain",
    background: "linear-gradient(115deg, transparent 38%, #ff9ad5 44%, #9ae7ff 48%, #b6ff9a 52%, #fff59a 56%, transparent 62%)",
    backgroundSize: "300% 300%", mixBlendMode: "overlay", opacity: 0.9,
  };
  const inner = (
    <span className="relative flex items-center justify-center" style={art}>
      <img src={img} alt="" loading="lazy" style={{ ...art, filter: frame === "diecut" ? OUTLINE : undefined }} />
      {shiny && <span className="sticker-shine" style={shimmer} />}
    </span>
  );
  const box: CSSProperties = { width: size, height: size, rotate: `${tilt(id)}deg` };
  if (frame === "diecut") return <span className="flex items-center justify-center" style={box}>{inner}</span>;
  return (
    <span style={box} className={`flex items-center justify-center bg-white shadow-[0_4px_8px_rgb(0_0_0/0.25)] ${frame === "badge" ? "rounded-full ring-4 ring-white" : "rounded-2xl ring-1 ring-black/5 shadow-[inset_0_-4px_0_rgb(0_0_0/0.08),0_4px_8px_rgb(0_0_0/0.25)]"} ${shiny ? "bg-gradient-to-br from-white via-pink-50 to-sky-100" : ""}`}>
      {inner}
    </span>
  );
}

export default function StickerApproval() {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [frame, setFrame] = useState<Frame>("diecut");
  const [shiny, setShiny] = useState(false);
  const [saved, setSaved] = useState<"loading" | "saved" | "saving" | "error">("loading");
  const loaded = useRef(false);

  useEffect(() => {
    fetch(ENDPOINT).then((r) => r.json()).then((d) => {
      setDecisions(d.decisions ?? {});
      if (d.frame in FRAMES) setFrame(d.frame);
      loaded.current = true;
      setSaved("saved");
    }).catch(() => setSaved("error"));
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    setSaved("saving");
    const t = setTimeout(() => {
      fetch(ENDPOINT, { method: "PUT", body: JSON.stringify({ frame, decisions }) }).then((r) => setSaved(r.ok ? "saved" : "error")).catch(() => setSaved("error"));
    }, 400);
    return () => clearTimeout(t);
  }, [decisions, frame]);

  const toggle = (id: string) => setDecisions((d) => {
    // Tap cycles: undecided → ✓ → ✗ → undecided.
    const next = { ...d };
    if (!d[id]) next[id] = "yes"; else if (d[id] === "yes") next[id] = "no"; else delete next[id];
    return next;
  });
  const setAll = (ids: string[], v: Decision) => setDecisions((d) => ({ ...d, ...Object.fromEntries(ids.filter((id) => !d[id]).map((id) => [id, v])) }));

  const totals = albums.map((a) => a.stickers.filter((s) => decisions[s.id] === "yes").length);

  return (
    <div className="container mx-auto px-4 pb-28 pt-4" dir="rtl">
      <style>{`.sticker-shine{animation:shine 3s linear infinite}@keyframes shine{from{background-position:100% 100%}to{background-position:0 0}}@media (prefers-reduced-motion:reduce){.sticker-shine{animation:none;background-position:50% 50%}}`}</style>
      <h1 className="font-display text-3xl font-bold">אישור מדבקות</h1>
      <p className="mt-1 text-muted-foreground">
        נגיעה במדבקה: ✓ מאושרת → ✗ נדחתה → בלי החלטה. בכל אלבום צריך {PER_ALBUM} מאושרות; השאר רזרבה.
        האיור: Fluent Emoji של Microsoft (רישיון MIT).
      </p>

      <div className="sticky top-0 z-20 -mx-4 mt-3 flex flex-wrap items-center gap-2 bg-background/95 px-4 py-2 shadow-sm">
        <span className="font-bold">מסגרת:</span>
        {(Object.keys(FRAMES) as Frame[]).map((f) => (
          <button key={f} onClick={() => setFrame(f)} className={`min-h-11 rounded-full px-4 ${frame === f ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{FRAMES[f]}</button>
        ))}
        <label className="flex min-h-11 items-center gap-2 px-2"><input type="checkbox" checked={shiny} onChange={(e) => setShiny(e.target.checked)} className="h-5 w-5" /> ✨ להראות כמנצנצות</label>
        <span className={`ms-auto text-sm ${saved === "error" ? "font-bold text-destructive" : "text-muted-foreground"}`}>
          {{ loading: "טוען…", saving: "שומר…", saved: "נשמר ✓", error: "השמירה נכשלה" }[saved]}
        </span>
        <span className="w-full text-sm text-muted-foreground">{albums.map((a, i) => `${a.cover} ${totals[i]}/${PER_ALBUM}`).join(" · ")}</span>
      </div>

      {albums.map((a, i) => (
        <section key={a.id} className="mt-8">
          <div className="mb-3 flex flex-wrap items-baseline gap-3">
            <h2 className="font-display text-2xl font-bold">{a.cover} {a.name}</h2>
            <span className={totals[i] === PER_ALBUM ? "font-bold text-green-600" : totals[i] > PER_ALBUM ? "font-bold text-destructive" : "text-muted-foreground"}>
              {totals[i]}/{PER_ALBUM} מאושרות · {a.stickers.length} מועמדות
            </span>
            <button onClick={() => setAll(a.stickers.map((s) => s.id), "yes")} className="min-h-11 rounded-xl bg-muted px-3 text-sm">✓ לאשר את כל מה שלא הוחלט</button>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-3">
            {a.stickers.map((s) => {
              const d = decisions[s.id];
              return (
                <button key={s.id} onClick={() => toggle(s.id)} aria-pressed={d === "yes"} aria-label={`${s.word}: ${d === "yes" ? "מאושרת" : d === "no" ? "נדחתה" : "בלי החלטה"}`}
                  className={`relative flex flex-col items-center gap-1 rounded-2xl p-2 transition ${d === "yes" ? "bg-green-100 ring-4 ring-green-500" : d === "no" ? "bg-muted opacity-40" : "bg-card ring-1 ring-border"}`}>
                  <Sticker src={s.src} frame={frame} shiny={shiny} id={s.id} />
                  <span className="text-sm font-semibold" dir="ltr">{s.word}</span>
                  {d && <span className={`absolute end-1 top-1 rounded-full px-1.5 text-sm font-bold text-white ${d === "yes" ? "bg-green-600" : "bg-red-600"}`}>{d === "yes" ? "✓" : "✗"}</span>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
