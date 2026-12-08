import { createContext, useContext, useState, type ReactNode } from "react";
import { useFamily } from "@/family/FamilyStore";
import { stopSpeech } from "@/lib/speech";

/**
 * The device's 🔇 for everything the app says by itself (🔊 still speaks): one per Child on the device, or one for the
 * device with no Playing Child. The key is Math's old 🔇, so a Child who muted Math stays muted.
 */
const muteKey = (childId: string | undefined) => (childId ? `math-mute:${childId}` : "math-mute");

function readMuted(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

const MuteContext = createContext<[muted: boolean, toggle: () => void]>([false, () => {}]);

/** Holds 🔇 for the Playing Child (or the device). What this visit set wins, so it holds when storage refuses to remember it. */
export function MuteProvider({ children }: { children: ReactNode }) {
  const key = muteKey(useFamily().playingChild?.id);
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const muted = chosen[key] ?? readMuted(key);
  const toggle = () => {
    try {
      localStorage.setItem(key, muted ? "0" : "1");
    } catch {
      // Not remembered on this device; this visit still honours it.
    }
    if (!muted) stopSpeech();
    setChosen((s) => ({ ...s, [key]: !muted }));
  };
  return <MuteContext.Provider value={[muted, toggle]}>{children}</MuteContext.Provider>;
}

/** Whether 🔇 is on for the Playing Child (or the device), and its toggle. Turning it on silences what is being said. */
export const useMute = () => useContext(MuteContext);
