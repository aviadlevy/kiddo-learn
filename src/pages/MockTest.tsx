import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useFamily } from "@/family/FamilyStore";
import { useDifficulty } from "@/context/DifficultyContext";
import ActiveListBanner from "@/components/ActiveListBanner";
import SpellingRound from "@/components/SpellingRound";
import { shuffleArray } from "@/lib/shuffle";
import PageTitle from "@/components/PageTitle";
import { PAGE_TITLES } from "@/data/pageTitles";
import RoundEndMoment from "@/guide/RoundEndMoment";
import Guide from "@/guide/Guide";
import { preloadRoundEnd } from "@/guide/sayLine";
import Emoji from "@/components/Emoji";

/** One pass over every Word in the Active List, shuffled and with no help, ending in a score. */
export default function MockTest() {
  const { activeList, activeWords } = useFamily();
  // Restarting remounts the test, so it reshuffles and starts from the first Word.
  const [attempt, setAttempt] = useState(0);

  if (!activeList) {
    return (
      <div className="container mx-auto px-4 py-8 text-center" dir="rtl">
        <PageTitle {...PAGE_TITLES.mockTest} className="mb-4" />
        <p className="font-body text-lg text-muted-foreground">מבחן תרגול זמין כשההורים בוחרים רשימת מילים.</p>
      </div>
    );
  }
  return <MockTestRun key={`${attempt}:${activeList.id}:${activeWords.length}`} listId={activeList.id} onRestart={() => setAttempt((a) => a + 1)} />;
}

/** One Mock Test on the Word List `listId`, which its result is saved against. */
function MockTestRun({ listId, onRestart }: { listId: string; onRestart(): void }) {
  const { activeWords, recordAnswer, saveMockTestResult } = useFamily();
  const { difficulty } = useDifficulty();
  const [words] = useState(() => shuffleArray(activeWords));
  const [index, setIndex] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [momentDone, setMomentDone] = useState(false);
  useEffect(preloadRoundEnd, []);

  const word = words[index];
  const isLast = index === words.length - 1;

  const handleComplete = (correct: boolean) => {
    recordAnswer(word.english, correct, difficulty, correct ? 1 : 0);
    const nextWrong = correct ? wrong : [...wrong, word.english];
    setWrong(nextWrong);
    // Saved as soon as the last Word is answered, so leaving from the feedback screen still keeps it.
    if (isLast) saveMockTestResult(listId, words.length, nextWrong);
  };

  const handleNext = () => (isLast ? setFinished(true) : setIndex((i) => i + 1));

  return (
    <div className="container mx-auto px-4 py-8">
      <PageTitle {...PAGE_TITLES.mockTest} />
      {/* The Mock Test checks the whole list, so it doesn't offer Tricky Practice. */}
      <ActiveListBanner offerTrickyPractice={false} />

      {finished ? (
        <div role="status" aria-label="תוצאת מבחן תרגול" className="mx-auto max-w-sm rounded-2xl bg-card p-6 text-center shadow-lg" dir="rtl">
          <p className="font-display text-xl font-bold text-foreground">הציון שלך</p>
          <p className="my-2 font-display text-5xl font-bold text-primary" dir="ltr">{`${words.length - wrong.length}/${words.length}`}</p>
          {wrong.length > 0 ? (
            <>
              <p className="mt-4 font-body font-semibold text-muted-foreground">מילים לתרגל:</p>
              <ul className="mt-2 flex flex-wrap justify-center gap-2" dir="ltr">
                {wrong.map((english) => (
                  <li key={english} className="rounded-full bg-destructive/15 px-3 py-1 font-bold text-destructive">{english}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-4 font-body font-semibold text-fun-green">הכל נכון!</p>
          )}
          <div className="mt-6 flex justify-center gap-3">
            <button onClick={onRestart} className="rounded-xl bg-primary px-5 py-3 font-bold text-primary-foreground shadow-md"><Emoji char="🔄" /> שוב</button>
            <Link to="/english" className="rounded-xl bg-muted px-5 py-3 font-bold text-muted-foreground"><Emoji char="🏠" /> בית</Link>
          </div>
          <RoundEndMoment onClose={() => setMomentDone(true)} />
        </div>
      ) : (
        <>
          <p className="mb-6 text-center font-body text-lg text-muted-foreground" dir="rtl">
            {`מילה ${index + 1} מתוך ${words.length}`}
          </p>
          {/* No help, whatever the Difficulty: the score should be honest. */}
          <SpellingRound key={index} word={word} help={false} canHear={false} onComplete={handleComplete}
            nextLabel={isLast ? "🏁 סיום" : "מילה הבאה ◀"} onNext={handleNext} />
        </>
      )}
      {/* Pandi stays away during the test and appears at its end, once the round's moment is closed, so his bubble isn't hidden under it. */}
      {momentDone && <Guide mode="corner" />}
    </div>
  );
}
