import { useState } from "react";
import { useNavigate } from "react-router-dom";
import GradePicker, { gradeLabel } from "@/components/GradePicker";
import { useFamily } from "@/family/FamilyStore";
import { familyErrorOf } from "@/family/transport";
import { useMathGrade } from "@/math/useMathGrade";
import { useMathPageToContinue } from "@/math/backToMathHub";
import { hasClockLesson, topicsForGrade } from "@/math/catalogue";
import CardGrid from "@/components/CardGrid";
import StickerAlbum from "@/stickers/StickerAlbum";
import StickerReveal from "@/stickers/StickerReveal";
import Emoji from "@/components/Emoji";

const CARD_COLORS = ["bg-fun-orange", "bg-fun-blue", "bg-fun-green", "bg-fun-pink", "bg-primary"];

/** The Math hub: the Grade it plays and its Topics. */
export default function MathHub() {
  const { playingChild } = useFamily();
  const { grade, setGrade } = useMathGrade();
  const [error, setError] = useState<string | null>(null);
  const next = useMathPageToContinue();
  const navigate = useNavigate();
  // A Playing Child's Grade is set here only while missing, then in Settings; a device's own can always change here.
  const showPicker = setGrade !== null && (!playingChild || grade === null);
  const topics = grade === null ? [] : topicsForGrade(grade);

  return (
    <section aria-label="חשבון" className="container mx-auto flex flex-col items-center gap-4 px-4 py-12 text-center" dir="rtl">
      <div className="text-7xl"><Emoji char="🔢" /></div>
      <h1 className="font-display text-5xl font-bold text-foreground">חשבון</h1>
      {grade !== null && <p role="status" aria-label="כיתה" className="font-display text-2xl font-bold text-primary">{gradeLabel(grade)}</p>}
      {grade === null && !setGrade && <p className="font-body text-xl text-muted-foreground">בקשו מהורה לבחור כיתה</p>}
      {showPicker && (
        <>
          {grade === null && <p className="font-body text-xl text-muted-foreground">באיזו כיתה?</p>}
          <GradePicker
            value={grade}
            onChange={async (picked) => {
              const failed = await familyErrorOf(() => setGrade(picked));
              setError(failed);
              // That page sends the device back here if the picked Grade doesn't play it.
              if (!failed && next) navigate(next, { replace: true });
            }}
          />
        </>
      )}
      {error && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive">{error}</p>}
      <StickerAlbum />
      {/* A Sticker earned in a Math round the Child left shows here too. */}
      <StickerReveal />
      {grade !== null && hasClockLesson(grade) && (
        <div className="mt-6 w-full">
          <h2 className="mb-6 font-display text-3xl font-bold text-foreground"><Emoji char="📘" /> למידה</h2>
          <CardGrid items={[{ to: "/math/clock", emoji: "🕰️", title: "השעון", titleEn: "", description: "", color: "bg-fun-blue" }]} />
        </div>
      )}
      {topics.length > 0 && (
        <div className="mt-6 w-full">
          <h2 className="mb-6 font-display text-3xl font-bold text-foreground"><Emoji char="🎮" /> תרגול</h2>
          <CardGrid items={topics.map((topic, i) => ({
            to: `/math/${topic.id}`, emoji: topic.emoji, title: topic.name, titleEn: "", description: "", color: CARD_COLORS[i % CARD_COLORS.length],
          }))} />
        </div>
      )}
    </section>
  );
}
