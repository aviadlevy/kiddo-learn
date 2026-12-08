import { useLocation, useNavigate } from "react-router-dom";
import { useFamily } from "@/family/FamilyStore";
import Emoji from "@/components/Emoji";

const PRACTICE_GAMES = ["/match", "/spelling"];

/**
 * Tells the Child which Word List the Word Games are playing, and offers Tricky Practice on it.
 * Hidden for All Words, unless it is a Locked List.
 */
export default function ActiveListBanner({ offerTrickyPractice = true }: { offerTrickyPractice?: boolean }) {
  const { activeList, activeWords, listLocked, trickyWords, trickyPractice, setTrickyPractice } = useFamily();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!activeList && !listLocked) return null;

  const toggleTrickyPractice = () => {
    setTrickyPractice(!trickyPractice);
    // Match needs 2 Words; Spelling plays with one.
    if (!trickyPractice && !PRACTICE_GAMES.includes(pathname)) navigate(trickyWords.length >= 2 ? "/match" : "/spelling");
  };

  return (
    <div className="mx-auto mb-2 flex max-w-md flex-col gap-2 sm:mb-4">
      <p role="status" aria-label="רשימה פעילה" dir="rtl" className="rounded-2xl bg-primary/15 px-4 py-1.5 text-center font-display font-bold text-foreground sm:py-3">
        <Emoji char="📝" /> מתרגלים: <bdi>{activeList?.name ?? "כל המילים"}</bdi> ({activeWords.length} מילים){listLocked && <> <Emoji char="🔒" /></>}
      </p>
      {activeList && offerTrickyPractice && trickyWords.length > 0 && (
        <button onClick={toggleTrickyPractice} aria-pressed={trickyPractice} dir="rtl"
          className={`min-h-11 rounded-2xl px-4 py-2 font-display font-bold shadow-md sm:py-3 ${trickyPractice ? "bg-fun-orange text-card" : "bg-card text-foreground"}`}>
          <Emoji char="🔁" />{` מילים מאתגרות (${trickyWords.length})`}
        </button>
      )}
    </div>
  );
}
