/**
 * Pandi's fixed lines, by stable id: the bubble shows `text`, and #116 renders his voice from each line
 * (adding a hand-checked `ipa` beside `text`), so an id must never change once its file exists.
 * Pandi is male in his own words and speaks to the Child in the plural; each line fits two lines of a 360px phone's bubble.
 */
export interface Line {
  readonly text: string;
}

export const LINES = {
  subjects: { text: "מה לומדים היום, אנגלית או חשבון?" },
  english: { text: "בואו נבחר משחק. אני פה לעזור!" },
  math: { text: "איזה נושא בחשבון בא לכם היום?" },
  "math-round": { text: "קראו את התרגיל, וענו למטה." },
  clock: { text: "הזיזו את המחוגים, ותשמעו מה השעה." },
  letters: { text: "לחצו על אות כדי לשמוע אותה." },
  vocabulary: { text: "לחצו על כרטיס כדי לגלות את התרגום." },
  reading: { text: "קראו את המשפט והשלימו את המילה." },
  memory: { text: "הפכו קלפים ומצאו מילה ותרגום." },
  match: { text: "בחרו מילה באנגלית, ואז את התרגום." },
  spelling: { text: "אייתו את המילה באנגלית." },
  "mock-test-end": { text: "סיימתם את המבחן! אני גאה בכם." },
  progress: { text: "הנה כל מה שלמדתם. איזה יופי!" },
  // Shown after greetingPrefix's name; spoken without it, so his voice is never cut by the device voice.
  greeting: { text: "אני שמח שבאתם!" },
  fallback: { text: "אני פה אם צריך אותי!" },
  "round-end": { text: "כל הכבוד! סיימתם את הסבב!" },
  "round-end-sticker": { text: "יש! הרווחתם מדבקה חדשה!" },
  wrong: { text: "כמעט! נסו שוב" },
} as const satisfies Record<string, Line>;

export type LineId = keyof typeof LINES;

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
