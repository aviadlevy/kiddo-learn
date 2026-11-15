import { useEffect, useReducer } from "react";
import { useFamily } from "@/family/FamilyStore";
import { speakHebrew, useHebrewVoice } from "@/lib/speech";

/** The device's 🔇 for Math's automatic reading: one per Child on the device, or one for the device with no Playing Child. */
const muteKey = (childId: string | undefined) => (childId ? `math-mute:${childId}` : "math-mute");

function readMuted(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/**
 * Reads an Exercise aloud in Hebrew once when it appears (mount it keyed per Exercise), with 🔊 to replay and 🔇 to stop the automatic reading.
 * Renders nothing on a device without a Hebrew voice.
 */
export default function ExerciseSpeech({ spoken }: { spoken: string }) {
  const hasVoice = useHebrewVoice();
  const key = muteKey(useFamily().playingChild?.id);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const muted = readMuted(key);

  // Queued, so a "כל הכבוד" for the previous Exercise finishes first.
  useEffect(() => {
    if (hasVoice && !muted) speakHebrew(spoken, { queue: true });
  }, [hasVoice, muted, spoken]);

  if (!hasVoice) return null;
  const toggleMute = () => {
    localStorage.setItem(key, muted ? "0" : "1");
    rerender();
  };
  return (
    <div className="flex gap-3">
      <button type="button" aria-label="השמעה חוזרת" onClick={() => speakHebrew(spoken)} className="rounded-full bg-muted px-4 py-2 text-3xl shadow">🔊</button>
      <button type="button" role="switch" aria-checked={muted} aria-label="השתקת ההקראה" onClick={toggleMute}
        className={`rounded-full px-4 py-2 text-3xl shadow ${muted ? "bg-primary" : "bg-muted"}`}>🔇</button>
    </div>
  );
}
