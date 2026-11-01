import { useLocation, useNavigate } from "react-router-dom";
import { useFamily } from "@/family/FamilyStore";

const PRACTICE_GAMES = ["/match", "/spelling"];

/** Tells the Child which Word List the Word Games are playing (hidden for All Words), and offers Tricky Practice. */
export default function ActiveListBanner() {
  const { activeList, activeWords, trickyWords, trickyPractice, setTrickyPractice } = useFamily();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (!activeList && trickyWords.length === 0) return null;

  const toggleTrickyPractice = () => {
    setTrickyPractice(!trickyPractice);
    // Match needs 2 Words; Spelling plays with one.
    if (!trickyPractice && !PRACTICE_GAMES.includes(pathname)) navigate(trickyWords.length >= 2 ? "/match" : "/spelling");
  };

  return (
    <div className="mx-auto mb-4 flex max-w-md flex-col gap-2">
      {activeList && (
        <p role="status" aria-label="Active List" className="rounded-2xl bg-primary/15 px-4 py-3 text-center font-display font-bold text-foreground">
          {`📝 Practising: ${activeList.name} (${activeWords.length} words)`}
        </p>
      )}
      {trickyWords.length > 0 && (
        <button onClick={toggleTrickyPractice} aria-pressed={trickyPractice}
          className={`rounded-2xl px-4 py-3 font-display font-bold shadow-md ${trickyPractice ? "bg-fun-orange text-card" : "bg-card text-foreground"}`}>
          {`🔁 Tricky words (${trickyWords.length})`}
        </button>
      )}
    </div>
  );
}
