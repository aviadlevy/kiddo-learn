import { useEffect } from "react";
import { speakHebrew, useHebrewVoice } from "@/lib/speech";
import { useMute } from "@/context/MuteContext";
import Emoji from "@/components/Emoji";

/**
 * Reads an Exercise aloud in Hebrew once when it appears (mount it keyed per Exercise), with 🔊 to replay; Mute stops the automatic reading.
 * Renders nothing on a device without a Hebrew voice.
 */
export default function ExerciseSpeech({ spoken }: { spoken: string }) {
  const hasVoice = useHebrewVoice();
  const [muted] = useMute();

  // Queued, so a "כל הכבוד" for the previous Exercise finishes first. Not on `muted`: turning 🔇 off doesn't read the shown Exercise again.
  useEffect(() => {
    if (hasVoice && !muted) speakHebrew(spoken, { queue: true });
  }, [hasVoice, spoken]);

  if (!hasVoice) return null;
  return (
    <button type="button" aria-label="השמעה חוזרת" onClick={() => speakHebrew(spoken)} className="rounded-full bg-muted px-3 py-1 text-2xl shadow"><Emoji char="🔊" /></button>
  );
}
