import { playPandi, speakHebrew, stopPandi } from "@/lib/speech";
import { LINES, type LineId } from "./lines";

const URLS = import.meta.glob<string>("./voice/*.m4a", { eager: true, query: "?url", import: "default" });
const audios = new Map<LineId, HTMLAudioElement>();

function audioOf(id: LineId): HTMLAudioElement | undefined {
  const url = URLS[`./voice/${id}.m4a`];
  if (!url) return undefined;
  let audio = audios.get(id);
  if (!audio) {
    audio = new Audio(url);
    audio.preload = "auto";
    audios.set(id, audio);
  }
  return audio;
}

/** Starts loading a line's file, so it plays without a delay when it's said. */
export const preloadLine = (id: LineId) => void audioOf(id);

/** Preloads both end-of-round lines, when a round starts. */
export function preloadRoundEnd() {
  preloadLine("round-end");
  preloadLine("round-end-sticker");
}

/**
 * Says one of Pandi's lines in his rendered voice; the only way his lines are spoken. On a tap it cuts device speech and
 * starts inside the tap, where an iPhone allows audio. `waitForSpeech` (a line he says by himself) instead waits for device
 * speech to finish, so a Word being said is never cut. With no file, which happens only in development, the device voice says it.
 */
export function sayLine(id: LineId, { waitForSpeech = false } = {}) {
  const audio = audioOf(id);
  if (!audio) return speakHebrew(LINES[id].text, { queue: waitForSpeech });
  playPandi(audio, { waitForSpeech });
}

/** Silences Pandi's line, or the one still waiting to start. */
export const stopLine = stopPandi;
