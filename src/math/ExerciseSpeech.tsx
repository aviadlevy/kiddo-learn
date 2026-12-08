import { useEffect, useState } from "react";
import { useFamily } from "@/family/FamilyStore";
import { speakHebrew, useHebrewVoice } from "@/lib/speech";
import Emoji from "@/components/Emoji";

/** The device's 🔇 for Math's automatic reading and "כל הכבוד" (🔊 still speaks): one per Child on the device, or one for the device with no Playing Child. */
const muteKey = (childId: string | undefined) => (childId ? `math-mute:${childId}` : "math-mute");

function readMuted(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** Whether 🔇 is on for this Child (or the device), read now: for speech outside a round, such as Pandi's. */
export const mathMuted = (childId: string | undefined) => readMuted(muteKey(childId));

/**
 * Whether 🔇 is on for the Playing Child (or the device), and its toggle. Held for the whole round,
 * so it still holds when the device's storage refuses to remember it.
 */
export function useMathMute(): [muted: boolean, toggle: () => void] {
  const key = muteKey(useFamily().playingChild?.id);
  const [muted, setMuted] = useState(() => ({ key, on: readMuted(key) }));
  const on = muted.key === key ? muted.on : readMuted(key);
  const toggle = () => {
    try {
      localStorage.setItem(key, on ? "0" : "1");
    } catch {
      // Not remembered on this device; the round still honours it.
    }
    setMuted({ key, on: !on });
  };
  return [on, toggle];
}

/**
 * Reads an Exercise aloud in Hebrew once when it appears (mount it keyed per Exercise), with 🔊 to replay and 🔇 to stop the automatic reading.
 * Renders nothing on a device without a Hebrew voice.
 */
export default function ExerciseSpeech({ spoken, muted, onToggleMute }: { spoken: string; muted: boolean; onToggleMute(): void }) {
  const hasVoice = useHebrewVoice();

  // Queued, so a "כל הכבוד" for the previous Exercise finishes first. Not on `muted`: turning 🔇 off doesn't read the shown Exercise again.
  useEffect(() => {
    if (hasVoice && !muted) speakHebrew(spoken, { queue: true });
  }, [hasVoice, spoken]);

  if (!hasVoice) return null;
  return (
    <div className="flex gap-3">
      <button type="button" aria-label="השמעה חוזרת" onClick={() => speakHebrew(spoken)} className="rounded-full bg-muted px-3 py-1 text-2xl shadow"><Emoji char="🔊" /></button>
      <MuteSwitch muted={muted} onToggle={onToggleMute} />
    </div>
  );
}

/** The 🔇 switch of Math's speech (see useMathMute). */
export function MuteSwitch({ muted, onToggle }: { muted: boolean; onToggle(): void }) {
  return (
    <button type="button" role="switch" aria-checked={muted} aria-label="השתקת ההקראה" onClick={onToggle}
      className={`rounded-full px-3 py-1 text-2xl shadow ${muted ? "bg-primary" : "bg-muted"}`}><Emoji char="🔇" /></button>
  );
}
