import { useState } from "react";
import { DIFFICULTIES } from "@/context/DifficultyContext";
import { useFamily } from "@/family/FamilyStore";
import { childById } from "@/family/children";
import { isTrickyStreak, wordKey } from "@/family/rules";
import { localDate } from "@/family/dates";
import { Trend, daysUntil, lastDays, nextTestList, playedOn, problemWords, summaryOf, topicSummaries, trendOf } from "@/family/stats";
import { topicById } from "@/math/catalogue";
import type { DailyActivity, Game, Level, MockTestResult, WordList } from "@/family/transport";
import type { VocabWord } from "@/data/learningData";
import Emoji, { emojify } from "@/components/Emoji";
import { howMany } from "@/lib/howMany";

const card = "mx-auto mb-6 max-w-2xl rounded-2xl bg-card p-5 shadow-md";
const TREND: Record<Trend, { arrow: string; label: string }> = {
  up: { arrow: "⬆️", label: "עלייה" },
  down: { arrow: "⬇️", label: "ירידה" },
  flat: { arrow: "➡️", label: "ללא שינוי" },
};
const NO_MOCK_TEST = "עוד אין מבחן תרגול";

const scoreOf = (r: MockTestResult) => `${r.score}/${r.total}`;
const percent = (correct: number, answers: number) => `${Math.round((100 * correct) / answers)}%`;

const GAME_NAMES: Record<Game, string> = {
  letters: "🔤 אותיות",
  vocabulary: "📚 אוצר מילים",
  reading: "📖 קריאה",
  memory: "🧠 זיכרון",
  match: "🔗 התאמה",
  spelling: "✏️ איות",
  mockTest: "📝 מבחן תרגול",
};
const levelName = (level: Level) => {
  const info = DIFFICULTIES.find((d) => d.key === level)!;
  return `${info.emoji} ${info.labelHe}`;
};

/** The last 14 days played (English or Math), and this week's (the last 7 days') English answers, games and levels. */
function ActivitySection({ activity, today }: { activity: Record<string, DailyActivity>; today: string }) {
  const days = lastDays(today, 14);
  const week = summaryOf(activity, days.slice(-7));
  return (
    <section aria-label="פעילות" className={card}>
      <h2 className="mb-3 font-display text-xl font-bold text-foreground"><Emoji char="📅" /> פעילות</h2>
      {!days.some((d) => playedOn(activity[d])) ? (
        <p className="text-muted-foreground">עוד לא שיחקו ב-14 הימים האחרונים.</p>
      ) : (
        <>
          <ol aria-label="14 הימים האחרונים" className="mb-3 grid grid-cols-7 gap-1 sm:grid-cols-14" dir="ltr">
            {days.map((d) => {
              const played = playedOn(activity[d]);
              const label = `${Number(d.slice(8))}/${Number(d.slice(5, 7))} ${played ? "שיחקו ✅" : "לא שיחקו"}`;
              return (
                <li key={d} aria-label={label} title={label}
                  className={`rounded-md py-1 text-center text-xs font-semibold ${played ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                  {Number(d.slice(8))}
                </li>
              );
            })}
          </ol>
          <p className="font-semibold text-foreground">
            {week.answers > 0 ? `השבוע: ${howMany(week.answers, "תשובה אחת", "תשובות")} · ${percent(week.correct, week.answers)} נכונות` : "השבוע: אין תשובות באנגלית"}
          </p>
          {week.topGames.length > 0 && (
            <p className="text-foreground">{emojify(`משחקים מובילים: ${week.topGames.map(([game, n]) => `${GAME_NAMES[game]} ×${n}`).join(" · ")}`)}</p>
          )}
          {week.mainLevel && <p className="text-foreground">{emojify(`רמה עיקרית: ${levelName(week.mainLevel)}`)}</p>}
          {week.levels.length > 0 && (
            <ul aria-label="דיוק לפי רמה" className="mt-1 flex flex-wrap gap-2">
              {week.levels.map(([level, l]) => (
                <li key={level} className="rounded-full bg-accent px-3 py-1 text-sm font-semibold">
                  {emojify(`${levelName(level)}: ${percent(l.correct, l.answers)} (${l.correct}/${l.answers})`)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

/** The 10 Words with the most Mistakes in the last 30 days, each marked when Tricky now. */
function ProblemWordsSection({ activity, today, byKey, isTricky }: {
  activity: Record<string, DailyActivity>;
  today: string;
  byKey: Map<string, VocabWord>;
  isTricky(key: string): boolean;
}) {
  const problems = problemWords(activity, lastDays(today, 30));
  return (
    <section aria-label="מילים בעייתיות" className={card}>
      <h2 className="mb-3 font-display text-xl font-bold text-foreground"><Emoji char="⚠️" /> מילים בעייתיות</h2>
      {problems.length === 0 ? (
        <p className="text-muted-foreground">אין טעויות ב-30 הימים האחרונים <Emoji char="🎉" /></p>
      ) : (
        <ol className="flex flex-col gap-2">
          {problems.map(([key, mistakes]) => {
            // A Word renamed or deleted since shows under the key its Mistakes were counted by.
            const word = byKey.get(key);
            return (
              <li key={key} className="flex items-center gap-3 rounded-xl bg-accent/50 px-4 py-2">
                <span className="min-w-0 flex-1 font-semibold" dir="ltr">{word ? `${word.english} · ${word.hebrew}` : key}</span>
                <span className="font-semibold" dir="ltr" title="טעויות">{`×${mistakes}`}</span>
                {isTricky(key) && <span role="img" aria-label="מאתגרת עכשיו" title="מאתגרת עכשיו"><Emoji char="🔁" /></span>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** Each Topic played in the last 30 days, with answers, accuracy and rounds, weakest first. */
function MathSection({ activity, today }: { activity: Record<string, DailyActivity>; today: string }) {
  const topics = topicSummaries(activity, lastDays(today, 30));
  return (
    <section aria-label="חשבון" className={card}>
      <h2 className="mb-3 font-display text-xl font-bold text-foreground"><Emoji char="🔢" /> חשבון</h2>
      {topics.length === 0 ? (
        <p className="text-muted-foreground">עוד לא תרגלו חשבון ב-30 הימים האחרונים.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {topics.map(([id, t]) => {
            const topic = topicById(id);
            return (
              <li key={id} className="rounded-xl bg-accent/50 px-4 py-2 font-semibold">
                {emojify(`${topic ? `${topic.emoji} ${topic.name}` : id}: ${howMany(t.answers, "תשובה אחת", "תשובות")} · ${percent(t.correct, t.answers)} נכונות · ${howMany(t.rounds, "סיבוב אחד", "סיבובים")}`)}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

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

/** Parent Device only: how one Child is doing, led by the nearest test, with a switcher when there are several Children. */
export default function Progress() {
  const { family, words, wordLists, childStates } = useFamily();
  const [chosenId, setChosenId] = useState<string>();

  if (family.role !== "parent") {
    return <p className="p-10 text-center font-display text-xl text-muted-foreground" dir="rtl">ההתקדמות מוצגת במכשיר הורה.</p>;
  }

  // A Child removed since they were chosen falls back to the first Child.
  const shown = childById(childStates, chosenId) ?? childStates[0];
  const { progress, mockTestHistory = {}, activity = {} } = shown;
  const isTricky = (key: string) => isTrickyStreak(progress[wordKey(key)]);
  const byKey = new Map(words.map((w) => [wordKey(w.english), w]));
  const trickyIn = (list: WordList) => list.words.filter(isTricky).map((key) => byKey.get(key)?.english ?? key);
  const historyOf = (list: WordList) => mockTestHistory[list.id] ?? [];
  const today = localDate();
  const next = nextTestList(wordLists, today);
  const nextHistory = next ? historyOf(next) : [];
  const nextTricky = next ? trickyIn(next) : [];
  const empty = wordLists.length === 0 && Object.keys(activity).length === 0;

  return (
    <div className="container mx-auto px-4 py-8" dir="rtl">
      <h1 className="mb-6 text-center font-display text-4xl font-bold text-foreground"><Emoji char="📈" /> התקדמות</h1>

      {childStates.length > 1 && (
        <div role="radiogroup" aria-label="ילד/ה" className="mx-auto mb-6 flex max-w-2xl flex-wrap justify-center gap-2">
          {childStates.map(({ child }) => (
            <button key={child.id} type="button" role="radio" aria-checked={child.id === shown.child.id}
              onClick={() => setChosenId(child.id)}
              className={`min-h-11 rounded-full px-4 py-2 font-display font-bold ${child.id === shown.child.id ? "bg-primary text-primary-foreground" : "bg-card text-foreground shadow-sm hover:bg-muted"}`}>
              <Emoji char={child.emoji} />{` ${child.nickname}`}
            </button>
          ))}
        </div>
      )}

      <section aria-label="אנגלית">
      {empty && (
        <p className={`${card} text-center text-muted-foreground`}>
          עוד אין נתונים. הכינו רשימת מילים בהגדרות, וכאן תופיע ההתקדמות של {shown.child.nickname}. <Emoji char="🌱" />
        </p>
      )}

      {next && (
        <section aria-label="המבחן הבא" className={card}>
          <h2 className="font-display text-xl font-bold text-foreground"><Emoji char="🎯" /> המבחן הבא: {next.name}</h2>
          <p className="mb-3 font-bold text-primary">{daysLeft(daysUntil(next.testDate!, today))}</p>
          {nextHistory.length > 0 ? <ScoreChart history={nextHistory} /> : <p className="text-muted-foreground">{NO_MOCK_TEST}</p>}
          <h3 className="mt-3 font-display font-bold text-foreground"><Emoji char="🔁" /> מילים מאתגרות</h3>
          {nextTricky.length > 0
            ? <ul className="flex flex-wrap gap-2" dir="ltr">{nextTricky.map((w) => <li key={w} className="rounded-full bg-accent px-3 py-1 font-semibold">{w}</li>)}</ul>
            : <p className="text-muted-foreground">אין מילים מאתגרות <Emoji char="🎉" /></p>}
        </section>
      )}

      {wordLists.length > 0 && (
        <section aria-label="כל רשימות המילים" className={card}>
          <h2 className="mb-3 font-display text-xl font-bold text-foreground"><Emoji char="📝" /> כל הרשימות</h2>
          <div className="flex flex-col gap-2">
            {wordLists.map((list) => {
              const history = historyOf(list);
              const trend = trendOf(history);
              return (
                <div key={list.id} role="group" aria-label={list.name} className="flex flex-wrap items-center gap-3 rounded-xl bg-accent/50 px-4 py-3">
                  <p className="min-w-0 flex-1 font-display font-bold text-foreground">{list.name}</p>
                  {history.length > 0
                    ? <span className="font-semibold" dir="ltr"><Emoji char="📊" />{` ${scoreOf(history[history.length - 1])}`}</span>
                    : <span className="text-sm text-muted-foreground">{NO_MOCK_TEST}</span>}
                  {trend && <span role="img" aria-label={TREND[trend].label}><Emoji char={TREND[trend].arrow} /></span>}
                  <span className="font-semibold" dir="ltr"><Emoji char="🔁" />{` ${trickyIn(list).length}`}</span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!empty && <ProblemWordsSection activity={activity} today={today} byKey={byKey} isTricky={isTricky} />}
      {!empty && <ActivitySection activity={activity} today={today} />}
      </section>

      <MathSection activity={activity} today={today} />
    </div>
  );
}
