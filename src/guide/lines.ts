/**
 * Pandi's fixed lines, by stable id: the bubble shows `text`, and his voice in `voice/<id>.m4a` is rendered from the
 * hand-checked `ipa` (scripts/render-pandi-voice.py), so an id must never change once its file exists.
 * Keep each entry on one line, `id: { text: "...", ipa: "..." }`: the render script reads them that way.
 * Pandi is male in his own words and speaks to the Child in the plural; each line fits two lines of a 360px phone's bubble.
 */
export interface Line {
  readonly text: string;
  /** What the voice says, in the TTS's IPA; checked by hand, since diacritizers misread the plural commands. */
  readonly ipa: string;
}

export const LINES = {
  subjects: { text: "מה לומדים היום, אנגלית או חשבון?", ipa: "mˈa lomdˈim hajˈom, ʔanɡlˈit ʔˈo χeʃbˈon?" },
  english: { text: "בואו נבחר משחק. אני פה לעזור!", ipa: "bˈoʔu nivχˈaʁ misχˈak. ʔanˈi pˈo laʔazˈoʁ!" },
  math: { text: "איזה נושא בחשבון בא לכם היום?", ipa: "ʔˈejze nosˈe beχeʃbˈon bˈa laχˈem hajˈom?" },
  "math-round": { text: "קראו את התרגיל, וענו למטה.", ipa: "kiʁʔˈu ʔˈet hataʁɡˈil, vaʔanˈu lemˈata." },
  clock: { text: "הזיזו את המחוגים, ותשמעו מה השעה.", ipa: "hazˈizu ʔˈet hameχoɡˈim, vetiʃmeʔˈu mˈa haʃaʔˈa." },
  letters: { text: "לחצו על אות כדי לשמוע אותה.", ipa: "laχatsˈu ʔˈal ʔˈot kedˈej liʃmˈoa ʔotˈa." },
  vocabulary: { text: "לחצו על כרטיס כדי לגלות את התרגום.", ipa: "laχatsˈu ʔˈal kaʁtˈis kedˈej leɡalˈot ʔˈet hataʁɡˈum." },
  reading: { text: "קראו את המשפט והשלימו את המילה.", ipa: "kiʁʔˈu ʔˈet hamiʃpˈat vehaʃlˈimu ʔˈet hamilˈa." },
  memory: { text: "הפכו קלפים ומצאו מילה ותרגום.", ipa: "hifχˈu klafˈim umitsʔˈu milˈa vetaʁɡˈum." },
  match: { text: "בחרו מילה באנגלית, ואז את התרגום.", ipa: "baχaʁˈu milˈa beʔanɡlˈit, veʔˈaz ʔˈet hataʁɡˈum." },
  spelling: { text: "אייתו את המילה באנגלית.", ipa: "ʔajtˈu ʔˈet hamilˈa beʔanɡlˈit." },
  "mock-test-end": { text: "סיימתם את המבחן! אני גאה בכם.", ipa: "sijˈamtem ʔˈet hamivχˈan! ʔanˈi ɡeʔˈe baχˈem." },
  progress: { text: "הנה כל מה שלמדתם. איזה יופי!", ipa: "hˈine kˈol mˈa ʃelemˈadtem. ʔˈejze jˈofi!" },
  // Shown after greetingPrefix's name; spoken without it, so his voice is never cut by the device voice.
  greeting: { text: "אני שמח שבאתם!", ipa: "ʔanˈi samˈeaχ ʃebˈatem!" },
  fallback: { text: "אני פה אם צריך אותי!", ipa: "ʔanˈi pˈo ʔˈim tsaʁˈiχ ʔotˈi!" },
  "round-end": { text: "כל הכבוד! סיימתם את הסבב!", ipa: "kˈol hakavˈod! sijˈamtem ʔˈet hasˈevev!" },
  "round-end-sticker": { text: "יש! הרווחתם מדבקה חדשה!", ipa: "jˈeʃ! hiʁvˈaχtem madbekˈa χadaʃˈa!" },
  wrong: { text: "כמעט! נסו שוב", ipa: "kimʔˈat! nasˈu ʃˈuv." },
} as const satisfies Record<string, Line>;

export type LineId = keyof typeof LINES;

/** Shown in the Spelling cheer peek, never spoken, so no voice file and not in LINES. */
export const CHEER_BUBBLE = "כל הכבוד!";

/** What the greeting's bubble shows before its line: the Child's nickname, never spoken. */
export const greetingPrefix = (nickname: string) => `היי ${nickname}!`;

const SCREENS: readonly [RegExp, LineId][] = [
  [/^\/$/, "subjects"],
  [/^\/english$/, "english"],
  [/^\/math$/, "math"],
  [/^\/math\/clock$/, "clock"],
  [/^\/math\/[^/]+$/, "math-round"],
  [/^\/letters$/, "letters"],
  [/^\/vocabulary$/, "vocabulary"],
  [/^\/reading$/, "reading"],
  [/^\/memory$/, "memory"],
  [/^\/match$/, "match"],
  [/^\/spelling$/, "spelling"],
  [/^\/mock-test$/, "mock-test-end"],
  [/^\/progress$/, "progress"],
];

/** The line for the screen at `pathname`; `fallback` on a screen without one of its own. */
export const screenLineId = (pathname: string): LineId => SCREENS.find(([re]) => re.test(pathname))?.[1] ?? "fallback";
