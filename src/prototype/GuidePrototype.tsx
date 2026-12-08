/**
 * PROTOTYPE (#103), throwaway: candidate guide characters (Fluent Emoji 3D, MIT) on the real screens.
 * Question: which character, where it sits (corner / top strip / moments only), and should Fluent art replace every emoji?
 * Settings live in localStorage so they survive navigation; ?guide=owl&place=B&fluent=1 seeds them for sharing.
 */
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { speakHebrew, useHebrewVoice } from "@/lib/speech";
import emojiMap from "./fluentEmojiMap.json";

const CDN = "https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/";
const art = (src: string) => CDN + src.split("/").map(encodeURIComponent).join("/");

const CHARACTERS = [
  { id: "owl", name: "ינשוף", src: "assets/Owl/3D/owl_3d.png" },
  { id: "fox", name: "שועל", src: "assets/Fox/3D/fox_3d.png" },
  { id: "hedgehog", name: "קיפוד", src: "assets/Hedgehog/3D/hedgehog_3d.png" },
  { id: "penguin", name: "פינגווין", src: "assets/Penguin/3D/penguin_3d.png" },
  { id: "dragon", name: "דרקון", src: "assets/Dragon/3D/dragon_3d.png" },
  { id: "unicorn", name: "חד-קרן", src: "assets/Unicorn/3D/unicorn_3d.png" },
  { id: "panda", name: "פנדה", src: "assets/Panda/3D/panda_3d.png" },
  { id: "koala", name: "קואלה", src: "assets/Koala/3D/koala_3d.png" },
  { id: "turtle", name: "צב", src: "assets/Turtle/3D/turtle_3d.png" },
];
const PLACES = { A: "פינה", B: "פס עליון", C: "רק ברגעים" } as const;
type Place = keyof typeof PLACES;

// One line per screen, as the guide would say it.
const LINES: [RegExp, string][] = [
  [/^\/$/, "שלום! מה לומדים היום, אנגלית או חשבון?"],
  [/^\/english$/, "בואו נבחר משחק. אני פה אם צריך עזרה!"],
  [/^\/math$/, "איזה נושא בחשבון בא לך היום?"],
  [/^\/math\//, "קראו את התרגיל, וכתבו את התשובה למטה."],
  [/^\/letters$/, "לחצו על אות כדי לשמוע איך אומרים אותה."],
  [/^\/vocabulary$/, "לחצו על כרטיס כדי לשמוע את המילה."],
  [/^\/reading$/, "קראו את המילה בקול, ואז לחצו לשמוע אם צדקתם."],
  [/^\/memory$/, "הפכו שני כרטיסים ומצאו זוג: מילה ותרגום."],
  [/^\/match$/, "בחרו מילה באנגלית, ואז את התרגום שלה."],
  [/^\/spelling$/, "תסתכלו על התמונה ואייתו את המילה."],
  [/^\/mock-test$/, "מבחן קטן, בלי עזרה. אני מאמין בכם!"],
  [/^\/progress$/, "הנה כל מה שלמדתם. איזה יופי!"],
];
const lineFor = (p: string) => LINES.find(([re]) => re.test(p))?.[1] ?? "אני פה אם צריך אותי!";

const KEY = "prototype-guide";
type Settings = { guide: string; place: Place; fluent: boolean; bar: boolean };
function loadSettings(): Settings {
  const saved: Partial<Settings> = JSON.parse(localStorage.getItem(KEY) ?? "{}");
  const q = new URLSearchParams(location.search);
  return {
    guide: q.get("guide") ?? saved.guide ?? "panda",
    place: (q.get("place") as Place) ?? saved.place ?? "A",
    fluent: q.has("fluent") ? q.get("fluent") === "1" : saved.fluent ?? false,
    bar: saved.bar ?? true,
  };
}

const CSS = `
.pg-bob{animation:pg-bob 2.4s ease-in-out infinite}
@keyframes pg-bob{50%{transform:translateY(-4px) rotate(-3deg)}}
.pg-cheer{animation:pg-cheer .7s ease-in-out infinite alternate}
@keyframes pg-cheer{from{transform:translateY(0) rotate(-6deg) scale(1)}to{transform:translateY(-24px) rotate(6deg) scale(1.08)}}
.pg-pop{animation:pg-pop .35s ease-out both}
@keyframes pg-pop{from{transform:scale(.6);opacity:0}}
.pg-peek{animation:pg-peek .4s ease-out both}
@keyframes pg-peek{from{transform:translateY(100%)}}
.pg-tilt{animation:pg-tilt 1.2s ease-in-out infinite alternate}
@keyframes pg-tilt{from{transform:rotate(-8deg)}to{transform:rotate(8deg)}}
@media (prefers-reduced-motion:reduce){.pg-bob,.pg-cheer,.pg-pop,.pg-peek,.pg-tilt{animation:none}}
.pg-emoji{display:inline-block;height:1.15em;width:1.15em;vertical-align:-0.2em;object-fit:contain}
`;

const OUTLINE = "drop-shadow(2px 0 0 white) drop-shadow(-2px 0 0 white) drop-shadow(0 2px 0 white) drop-shadow(0 -2px 0 white) drop-shadow(0 3px 4px rgb(0 0 0 / 0.3))";

function Guide({ src, className = "" }: { src: string; className?: string }) {
  return <img src={art(src)} alt="" className={`object-contain ${className}`} style={{ filter: OUTLINE }} />;
}

function Bubble({ text, hasVoice, onClose }: { text: string; hasVoice: boolean; onClose?: () => void }) {
  return (
    <div dir="rtl" className="pg-pop relative flex items-center gap-2 rounded-2xl bg-card px-3 py-2 text-base font-semibold shadow-lg ring-1 ring-border">
      <span>{text}</span>
      <button aria-label="להקשיב שוב" disabled={!hasVoice} onClick={() => speakHebrew(text)} className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xl disabled:opacity-30" title={hasVoice ? "" : "אין קול עברי במכשיר"}>🔊</button>
      {onClose && <button aria-label="סגירה" onClick={onClose} className="min-h-11 min-w-8 text-muted-foreground">✕</button>}
    </div>
  );
}

/** Swaps emoji in the page's text for Fluent 3D images. Prototype-grade: it adds nodes beside React's text nodes and tidies them on change. */
function useFluentEverywhere(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const map = emojiMap as Record<string, string>;
    const re = /(\p{Extended_Pictographic}|[←-⇿➕-➗])️?/gu;
    const owned = new WeakMap<Text, { text: string; nodes: Node[] }>();
    const skip = (el: Element | null) => !el || !!el.closest("option,select,textarea,input,script,style,[data-pg]");
    const process = (t: Text) => {
      const prev = owned.get(t);
      if (prev && t.nodeValue === "") return; // already split by us
      if (prev) prev.nodes.forEach((n) => n.parentNode?.removeChild(n));
      const s = t.nodeValue ?? "";
      if (!re.test(s) || skip(t.parentElement)) return;
      re.lastIndex = 0;
      const frag: Node[] = [];
      let last = 0;
      for (const m of s.matchAll(re)) {
        const src = map[m[1]];
        if (!src) continue;
        frag.push(document.createTextNode(s.slice(last, m.index)));
        const img = document.createElement("img");
        img.src = art(src); img.alt = m[0]; img.className = "pg-emoji"; img.dataset.pgFluent = "";
        frag.push(img);
        last = m.index! + m[0].length;
      }
      if (!frag.length) return;
      frag.push(document.createTextNode(s.slice(last)));
      frag.forEach((n) => n instanceof HTMLElement || ((n as Text & { pgFluent?: boolean }).pgFluent = true));
      t.after(...frag);
      observer.disconnect();
      t.nodeValue = "";
      owned.set(t, { text: s, nodes: frag });
      watch();
    };
    const sweep = (root: Node) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const all: Text[] = [];
      while (w.nextNode()) if (!(w.currentNode as Text & { pgFluent?: boolean }).pgFluent) all.push(w.currentNode as Text);
      all.forEach(process);
    };
    const observer = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === "characterData" && m.target instanceof Text && !(m.target as Text & { pgFluent?: boolean }).pgFluent) {
          const prev = owned.get(m.target);
          if (prev) { prev.nodes.forEach((n) => n.parentNode?.removeChild(n)); owned.delete(m.target); }
          process(m.target);
        }
        m.addedNodes.forEach((n) => n.nodeType === Node.TEXT_NODE ? !(n as Text & { pgFluent?: boolean }).pgFluent && process(n as Text) : n instanceof Element && !n.matches("[data-pg-fluent]") && sweep(n));
        m.removedNodes.forEach((n) => n instanceof Text && owned.get(n)?.nodes.forEach((x) => x.parentNode?.removeChild(x)));
      }
    });
    const watch = () => observer.observe(document.getElementById("root")!, { subtree: true, childList: true, characterData: true });
    sweep(document.getElementById("root")!);
    watch();
    return () => { observer.disconnect(); location.reload(); };
  }, [on]);
}

export default function GuidePrototype() {
  const [s, setS] = useState(loadSettings);
  const set = (p: Partial<Settings>) => setS((o) => ({ ...o, ...p }));
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(s)), [s]);
  useFluentEverywhere(s.fluent);

  const { pathname } = useLocation();
  const hasVoice = useHebrewVoice();
  const ch = CHARACTERS.find((c) => c.id === s.guide) ?? CHARACTERS[0];
  const line = lineFor(pathname);
  const [open, setOpen] = useState(true);
  const [moment, setMoment] = useState<null | "win" | "oops">(null);
  const timer = useRef<number>();

  // The corner bubble opens on each new screen, then tucks away.
  useEffect(() => {
    setOpen(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 5000);
  }, [pathname, s.place]);

  const cycle = (d: number) => set({ guide: CHARACTERS[(CHARACTERS.indexOf(ch) + d + CHARACTERS.length) % CHARACTERS.length].id });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,[contenteditable]")) return;
      if (e.key === "ArrowLeft") cycle(1);
      if (e.key === "ArrowRight") cycle(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const play = (m: "win" | "oops") => {
    setMoment(m);
    speakHebrew(m === "win" ? "כל הכבוד! סיימתם את הסבב!" : "כמעט! נסו שוב.");
    if (m === "oops") window.setTimeout(() => setMoment(null), 2600);
  };

  return (
    <div data-pg>
      <style>{CSS}</style>

      {s.place === "B" && (
        <div className="container mx-auto flex items-center gap-2 px-4 pt-2" dir="rtl">
          <Guide src={ch.src} className="pg-bob h-14 w-14 shrink-0" />
          <Bubble text={line} hasVoice={hasVoice} />
        </div>
      )}

      {s.place === "A" && (
        <div className={`fixed start-3 z-40 flex items-end gap-2 ${s.bar && import.meta.env.DEV ? "bottom-40" : "bottom-3"}`} dir="rtl">
          <button aria-label={`${ch.name}: מה לעשות כאן`} onClick={() => setOpen((o) => !o)} className="shrink-0">
            <Guide src={ch.src} className="pg-bob h-20 w-20 sm:h-32 sm:w-32" />
          </button>
          {open && <div className="mb-8 max-w-[16rem] sm:mb-16 sm:max-w-sm sm:text-lg"><Bubble text={line} hasVoice={hasVoice} onClose={() => setOpen(false)} /></div>}
        </div>
      )}

      {moment === "win" && (
        <button onClick={() => setMoment(null)} aria-label="סגירה" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-primary/90 text-primary-foreground" dir="rtl">
          <Guide src={ch.src} className="pg-cheer h-56 w-56 sm:h-80 sm:w-80" />
          <span className="pg-pop font-display text-5xl font-bold">כל הכבוד!</span>
          <span className="text-xl">8 מתוך 10 · נגיעה כדי להמשיך</span>
        </button>
      )}

      {moment === "oops" && (
        <div className="pointer-events-none fixed inset-x-0 bottom-16 z-50 flex justify-center" dir="rtl">
          <div className="pg-peek flex items-end gap-2">
            <Guide src={ch.src} className="pg-tilt h-28 w-28 sm:h-40 sm:w-40" />
            <div className="mb-8 rounded-2xl bg-card px-4 py-2 text-lg font-bold shadow-lg ring-1 ring-border">כמעט! נסו שוב 💪</div>
          </div>
        </div>
      )}

      {/* Prototype switcher, not part of the design. */}
      {import.meta.env.DEV && (
        <div className="fixed inset-x-0 bottom-2 z-[60] flex justify-center px-2">
          {s.bar ? (
            <div className="flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl bg-zinc-900/95 p-1.5 text-sm text-white shadow-xl" dir="rtl">
              <button onClick={() => cycle(-1)} className="min-h-10 min-w-10 rounded-lg bg-white/10">▶</button>
              <span className="flex items-center gap-1 px-1"><img src={art(ch.src)} alt="" className="h-6 w-6" />{ch.name}</span>
              <button onClick={() => cycle(1)} className="min-h-10 min-w-10 rounded-lg bg-white/10">◀</button>
              <span className="mx-1 h-6 w-px bg-white/30" />
              {(Object.keys(PLACES) as Place[]).map((p) => (
                <button key={p} onClick={() => set({ place: p })} className={`min-h-10 rounded-lg px-2 ${s.place === p ? "bg-white text-zinc-900" : "bg-white/10"}`}>{p} {PLACES[p]}</button>
              ))}
              <span className="mx-1 h-6 w-px bg-white/30" />
              <button onClick={() => play("win")} className="min-h-10 rounded-lg bg-white/10 px-2">סוף סבב</button>
              <button onClick={() => play("oops")} className="min-h-10 rounded-lg bg-white/10 px-2">טעות</button>
              <label className="flex min-h-10 items-center gap-1 rounded-lg bg-white/10 px-2"><input type="checkbox" checked={s.fluent} onChange={(e) => set({ fluent: e.target.checked })} />Fluent בכל מקום</label>
              <button aria-label="הסתרת הסרגל" onClick={() => set({ bar: false })} className="min-h-10 min-w-10 rounded-lg bg-white/10">–</button>
            </div>
          ) : (
            <button onClick={() => set({ bar: true })} className="rounded-full bg-zinc-900/90 px-3 py-1 text-xs text-white">⚙ prototype</button>
          )}
        </div>
      )}
    </div>
  );
}
