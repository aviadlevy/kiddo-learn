import { useFamily } from "@/family/FamilyStore";
import { wordKey } from "@/family/rules";
import { Trend, daysUntil, localDate, nextTestList, trendOf } from "@/family/stats";
import type { MockTestResult, WordList } from "@/family/transport";

const card = "mx-auto mb-6 max-w-2xl rounded-2xl bg-card p-5 shadow-md";
const TREND: Record<Trend, { arrow: string; label: string }> = {
  up: { arrow: "⬆️", label: "עלייה" },
  down: { arrow: "⬇️", label: "ירידה" },
  flat: { arrow: "➡️", label: "ללא שינוי" },
};
const NO_MOCK_TEST = "עוד אין מבחן תרגול";

const scoreOf = (r: MockTestResult) => `${r.score}/${r.total}`;

function daysLeft(days: number) {
  if (days === 0) return "המבחן היום!";
  if (days === 1) return "המבחן מחר";
  return `עוד ${days} ימים`;
}

/** The Mock Test scores of one Word List over time, as a small line chart. */
function ScoreChart({ history }: { history: MockTestResult[] }) {
  const [width, height, pad] = [280, 90, 8];
  const points = history.map((r, i) => ({
    x: history.length === 1 ? width / 2 : pad + (i * (width - 2 * pad)) / (history.length - 1),
    y: pad + (1 - r.score / r.total) * (height - 2 * pad),
  }));
  return (
    <svg role="img" aria-label={`ציוני מבחני תרגול: ${history.map(scoreOf).join(", ")}`} viewBox={`0 0 ${width} ${height}`}
      className="w-full max-w-sm text-primary">
      <line x1={pad} x2={width - pad} y1={pad} y2={pad} className="stroke-border" strokeDasharray="4 4" />
      <line x1={pad} x2={width - pad} y1={height - pad} y2={height - pad} className="stroke-border" />
      <polyline points={points.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="currentColor" strokeWidth={3} strokeLinejoin="round" />
      {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={4} fill="currentColor" />)}
    </svg>
  );
}

/** Parent Device only: how the Child is doing, led by the nearest test. */
export default function Progress() {
  const { family, words, wordLists, isTricky, mockTestHistory } = useFamily();

  if (family.role !== "parent") {
    return <p className="p-10 text-center font-display text-xl text-muted-foreground" dir="rtl">ההתקדמות מוצגת במכשיר הורה.</p>;
  }

  const englishOf = new Map(words.map((w) => [wordKey(w.english), w.english]));
  const trickyIn = (list: WordList) => list.words.filter(isTricky).map((key) => englishOf.get(key) ?? key);
  const historyOf = (list: WordList) => mockTestHistory[list.id] ?? [];
  const today = localDate();
  const next = nextTestList(wordLists, today);

  return (
    <div className="container mx-auto px-4 py-8" dir="rtl">
      <h1 className="mb-6 text-center font-display text-4xl font-bold text-foreground">📈 התקדמות</h1>

      {wordLists.length === 0 && (
        <p className={`${card} text-center text-muted-foreground`}>
          עוד אין נתונים. הכינו רשימת מילים בהגדרות, וכאן תופיע ההתקדמות של {family.childNickname}. 🌱
        </p>
      )}

      {next && (
        <section aria-label="Next test" className={card}>
          <h2 className="font-display text-xl font-bold text-foreground">🎯 המבחן הבא: {next.name}</h2>
          <p className="mb-3 font-bold text-primary">{daysLeft(daysUntil(next.testDate!, today))}</p>
          {historyOf(next).length > 0 ? <ScoreChart history={historyOf(next)} /> : <p className="text-muted-foreground">{NO_MOCK_TEST}</p>}
          <h3 className="mt-3 font-display font-bold text-foreground">🔁 מילים מאתגרות</h3>
          {trickyIn(next).length > 0
            ? <ul className="flex flex-wrap gap-2" dir="ltr">{trickyIn(next).map((w) => <li key={w} className="rounded-full bg-accent px-3 py-1 font-semibold">{w}</li>)}</ul>
            : <p className="text-muted-foreground">אין מילים מאתגרות 🎉</p>}
        </section>
      )}

      {wordLists.length > 0 && (
        <section aria-label="Every Word List" className={card}>
          <h2 className="mb-3 font-display text-xl font-bold text-foreground">📝 כל הרשימות</h2>
          <div className="flex flex-col gap-2">
            {wordLists.map((list) => {
              const history = historyOf(list);
              const trend = trendOf(history);
              return (
                <div key={list.id} role="group" aria-label={list.name} className="flex flex-wrap items-center gap-3 rounded-xl bg-accent/50 px-4 py-3">
                  <p className="min-w-0 flex-1 font-display font-bold text-foreground">{list.name}</p>
                  {history.length > 0
                    ? <span className="font-semibold" dir="ltr">{`📊 ${scoreOf(history[history.length - 1])}`}</span>
                    : <span className="text-sm text-muted-foreground">{NO_MOCK_TEST}</span>}
                  {trend && <span role="img" aria-label={TREND[trend].label}>{TREND[trend].arrow}</span>}
                  <span className="font-semibold" dir="ltr">{`🔁 ${trickyIn(list).length}`}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
